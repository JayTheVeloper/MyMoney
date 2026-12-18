import type { AppState } from '../types/finance';
import { createInitialAppState, migrateV1ToV2, normalizeV2State } from './migration';

const DB_NAME = 'mymoney_v2_db';
const DB_VERSION = 1;
const STORE_NAME = 'state_store';
const STATE_KEY = 'app_state';
const BACKUP_LS_KEY = 'mymoney.v2.fallback';
const LEGACY_LS_KEY = 'mymoney.v1';
const LEGACY_MIGRATED_FLAG = 'mymoney.v1.migrated';

let dbPromise: Promise<IDBDatabase> | null = null;
let writeQueue: Promise<void> = Promise.resolve();

function openDb(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('IndexedDB unavailable'));
  }
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
    });
  }
  return dbPromise;
}

async function idbGet<T>(key: string): Promise<T | null> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.get(key);
    req.onsuccess = () => resolve((req.result as T) ?? null);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB read failed'));
  });
}

async function idbSet<T>(key: string, value: T): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.put(value, key);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error ?? new Error('IndexedDB write failed'));
  });
}

export interface LoadResult {
  state: AppState;
  migratedFromV1: boolean;
  recoveredWarning?: string;
}

export async function loadAppState(): Promise<LoadResult> {
  // 1. Try primary IndexedDB store
  try {
    const stored = await idbGet<Record<string, unknown>>(STATE_KEY);
    if (stored && typeof stored === 'object') {
      return { state: normalizeV2State(stored), migratedFromV1: false };
    }
  } catch {
    // Fall through to localStorage fallback
  }

  // 2. Try localStorage v2 fallback
  try {
    const rawFallback = localStorage.getItem(BACKUP_LS_KEY);
    if (rawFallback) {
      const parsed = JSON.parse(rawFallback);
      if (parsed && typeof parsed === 'object') {
        const normalized = normalizeV2State(parsed as Record<string, unknown>);
        await saveAppState(normalized);
        return { state: normalized, migratedFromV1: false };
      }
    }
  } catch {
    // Ignore corrupt fallback, try v1
  }

  // 3. One-time migration from legacy v1 localStorage['mymoney.v1']
  try {
    const legacyRaw = localStorage.getItem(LEGACY_LS_KEY);
    const alreadyMigrated = localStorage.getItem(LEGACY_MIGRATED_FLAG) === '1';
    if (legacyRaw && !alreadyMigrated) {
      const parsed = JSON.parse(legacyRaw);
      if (parsed && typeof parsed === 'object') {
        const migrated = migrateV1ToV2(parsed);
        await saveAppState(migrated);
        localStorage.setItem(LEGACY_MIGRATED_FLAG, '1');
        return { state: migrated, migratedFromV1: true };
      }
    }
  } catch {
    return {
      state: createInitialAppState('PHP'),
      migratedFromV1: false,
      recoveredWarning: 'Previous local data could not be parsed cleanly. Started with a fresh profile.',
    };
  }

  return { state: createInitialAppState('PHP'), migratedFromV1: false };
}

export function saveAppState(state: AppState): Promise<void> {
  // Validate serializability before overwriting anything
  let snapshotJson: string;
  try {
    snapshotJson = JSON.stringify(state);
    if (!snapshotJson || snapshotJson.length < 10) {
      return Promise.reject(new Error('Refusing to persist empty state'));
    }
  } catch (err) {
    return Promise.reject(err);
  }

  const clone = JSON.parse(snapshotJson) as AppState;

  writeQueue = writeQueue
    .catch(() => undefined)
    .then(async () => {
      try {
        await idbSet(STATE_KEY, clone);
      } catch {
        // Ignore IDB errors and ensure localStorage fallback gets updated
      }
      try {
        localStorage.setItem(BACKUP_LS_KEY, snapshotJson);
      } catch {
        // Quota might be tight if large photos were added; IDB handles photos cleanly
      }
    });

  return writeQueue;
}
