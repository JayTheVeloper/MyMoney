import { buildDefaultRatesToBase, isSupportedCurrency, resolveLegacyCurrency } from '../data/currencies';
import { createDefaultCategories, DEFAULT_ICON } from '../data/icons';
import type {
  AppState,
  Category,
  CurrencyCode,
  Holding,
  IconSpec,
  LegacyV1Backup,
  ProjectionConfig,
  SavingsPlan,
  Transaction,
  TransactionKind,
  ValueSnapshot,
} from '../types/finance';

export const CURRENT_SCHEMA_VERSION = 2;

export function createUid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

export function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function safeNumber(value: unknown, fallback = 0): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : fallback;
  if (typeof value === 'string') {
    const cleaned = value.replace(/,/g, '').trim();
    if (!cleaned) return fallback;
    const parsed = parseFloat(cleaned);
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  return fallback;
}

function safeNullableRate(value: unknown): number | null {
  if (value === '' || value === null || value === undefined) return null;
  const n = safeNumber(value, NaN);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

function safeDate(value: unknown, fallback = ''): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? trimmed : fallback;
}

function sanitizeIcon(raw: unknown, fallback: IconSpec = DEFAULT_ICON): IconSpec | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as Record<string, unknown>;
  const kind = r.kind === 'svg' || r.kind === 'emoji' || r.kind === 'photo' ? r.kind : null;
  const value = typeof r.value === 'string' && r.value.trim() ? r.value : null;
  const color = typeof r.color === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(r.color) ? r.color : fallback.color;
  if (!kind || !value) return undefined;
  return { kind, value, color };
}

export function createInitialAppState(baseCurrency: CurrencyCode = 'PHP'): AppState {
  const now = Date.now();
  const viewCurrency: CurrencyCode = baseCurrency === 'USD' ? 'PHP' : 'USD';
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    settings: {
      baseCurrency,
      viewCurrency,
      useViewCurrency: false,
      showGainInBaseWithFx: false,
      theme: 'system',
      privacyMode: false,
      groupInvestmentsBy: 'none',
      sortInvestmentsBy: 'manual',
      showArchivedHoldings: false,
      maturityNotifications: false,
      lastBackupAt: 0,
      backupReminderDismissedAt: 0,
    },
    categories: createDefaultCategories(),
    holdings: [],
    transactions: [],
    plans: [],
    projection: {
      mode: 'inv',
      start: 0,
      monthly: 5000,
      rate: 6,
      years: 20,
      fxDriftPct: 0,
      inflationPct: 3.5,
      useInflation: false,
      useAfterTax: false,
      scenarios: [],
    },
    rates: {
      base: baseCurrency,
      rates: buildDefaultRatesToBase(baseCurrency),
      manualOverrides: {},
      lastFetchedAt: 0,
      providerName: 'Offline defaults',
    },
    snapshots: [],
    pin: {
      enabled: false,
      saltHex: '',
      hashHex: '',
      autoLockMinutes: 2,
    },
    updatedAt: now,
  };
}

function matchOrCreateCategory(
  typeName: string,
  categories: Category[],
): string {
  const clean = (typeName || 'Other').trim();
  const existing = categories.find(
    (c) => c.name.toLowerCase() === clean.toLowerCase(),
  );
  if (existing) return existing.id;
  const newCat: Category = {
    id: `cat_${createUid()}`,
    name: clean,
    icon: { kind: 'svg', value: 'grid', color: '#6b7280' },
    order: categories.length,
  };
  categories.push(newCat);
  return newCat.id;
}

/**
 * Migrate a legacy v1 backup (`{ cur, inv, tx, plans, proj, updatedAt }`)
 * into a clean v2 `AppState`.
 */
export function migrateV1ToV2(v1: LegacyV1Backup): AppState {
  const baseCurrency = resolveLegacyCurrency(v1.cur);
  const state = createInitialAppState(baseCurrency);
  const now = typeof v1.updatedAt === 'number' && Number.isFinite(v1.updatedAt) ? v1.updatedAt : Date.now();
  const idMap = new Map<string, string>();

  const rawInv = Array.isArray(v1.inv) ? v1.inv : [];
  state.holdings = rawInv.map((item, idx): Holding => {
    const originalId = typeof item.id === 'string' && item.id.trim() ? item.id.trim() : `v1_${idx}_${createUid()}`;
    idMap.set(originalId, originalId);
    const catId = matchOrCreateCategory(typeof item.type === 'string' ? item.type : 'Other', state.categories);
    const invested = Math.max(0, safeNumber(item.inv, 0));
    const value = Math.max(0, safeNumber(item.val, invested));
    return {
      id: originalId,
      name: (typeof item.name === 'string' && item.name.trim()) ? item.name.trim() : `Investment ${idx + 1}`,
      categoryId: catId,
      currency: baseCurrency,
      invested,
      value,
      rate: safeNullableRate(item.rate),
      order: idx,
      createdAt: now,
      updatedAt: now,
    };
  });

  const rawTx = Array.isArray(v1.tx) ? v1.tx : [];
  state.transactions = rawTx
    .filter((tx) => tx && typeof tx === 'object')
    .map((tx): Transaction => {
      const kind: TransactionKind = tx.kind === 'wd' ? 'wd' : 'dep';
      const amt = Math.max(0, safeNumber(tx.amt, 0));
      const holdingId = typeof tx.hid === 'string' && idMap.has(tx.hid) ? tx.hid : (typeof tx.hid === 'string' ? tx.hid : '');
      return {
        id: typeof tx.id === 'string' && tx.id.trim() ? tx.id.trim() : createUid(),
        holdingId,
        date: safeDate(tx.date, todayIso()),
        kind,
        amount: amt,
        note: typeof tx.note === 'string' ? tx.note.trim() : '',
        fxRate: 1,
        baseAmount: amt,
        createdAt: now,
      };
    })
    .filter((tx) => tx.holdingId && tx.amount > 0);

  const rawPlans = Array.isArray(v1.plans) ? v1.plans : [];
  state.plans = rawPlans
    .filter((p) => p && typeof p === 'object')
    .map((p, idx): SavingsPlan => ({
      id: `plan_${idx}_${createUid()}`,
      name: typeof p.name === 'string' && p.name.trim() ? p.name.trim() : `Goal ${idx + 1}`,
      currency: baseCurrency,
      target: Math.max(0, safeNumber(p.target, 0)),
      date: safeDate(p.date, ''),
      saved: Math.max(0, safeNumber(p.saved, 0)),
      monthly: Math.max(0, safeNumber(p.monthly, 0)),
      rate: Math.max(0, safeNumber(p.rate, 3)),
      linkedHoldingIds: [],
      createdAt: now,
      updatedAt: now,
    }));

  if (v1.proj && typeof v1.proj === 'object') {
    const mode = v1.proj.mode === 'custom' ? 'custom' : (state.holdings.length > 0 ? 'inv' : 'custom');
    state.projection = {
      ...state.projection,
      mode,
      start: Math.max(0, safeNumber(v1.proj.start, 0)),
      monthly: Math.max(0, safeNumber(v1.proj.monthly, 5000)),
      rate: Math.max(0, safeNumber(v1.proj.rate, 6)),
      years: Math.max(1, Math.min(60, Math.round(safeNumber(v1.proj.years, 20)) || 20)),
    };
  } else {
    state.projection.mode = state.holdings.length > 0 ? 'inv' : 'custom';
  }

  // Record initial value snapshot if holdings exist
  if (state.holdings.length > 0) {
    const totalVal = state.holdings.reduce((s, h) => s + h.value, 0);
    const totalInv = state.holdings.reduce((s, h) => s + h.invested, 0);
    state.snapshots = [
      {
        date: todayIso(),
        totalBaseValue: totalVal,
        totalBaseInvested: totalInv,
        timestamp: now,
      },
    ];
  }

  state.updatedAt = now;
  return state;
}

/** Validate and normalize a v2 state object */
export function normalizeV2State(raw: Record<string, unknown>): AppState {
  const settingsRaw = (raw.settings && typeof raw.settings === 'object' ? raw.settings : {}) as Record<string, unknown>;
  const baseCurrency: CurrencyCode = isSupportedCurrency(String(settingsRaw.baseCurrency))
    ? (String(settingsRaw.baseCurrency) as CurrencyCode)
    : 'PHP';
  const baseState = createInitialAppState(baseCurrency);

  const viewCurrency: CurrencyCode = isSupportedCurrency(String(settingsRaw.viewCurrency))
    ? (String(settingsRaw.viewCurrency) as CurrencyCode)
    : baseState.settings.viewCurrency;

  baseState.settings = {
    ...baseState.settings,
    baseCurrency,
    viewCurrency,
    useViewCurrency: Boolean(settingsRaw.useViewCurrency),
    showGainInBaseWithFx: Boolean(settingsRaw.showGainInBaseWithFx),
    theme: settingsRaw.theme === 'light' || settingsRaw.theme === 'dark' ? settingsRaw.theme : 'system',
    privacyMode: Boolean(settingsRaw.privacyMode),
    groupInvestmentsBy:
      settingsRaw.groupInvestmentsBy === 'category' || settingsRaw.groupInvestmentsBy === 'provider'
        ? settingsRaw.groupInvestmentsBy
        : 'none',
    sortInvestmentsBy:
      settingsRaw.sortInvestmentsBy === 'valueDesc' ||
      settingsRaw.sortInvestmentsBy === 'gainDesc' ||
      settingsRaw.sortInvestmentsBy === 'nameAsc'
        ? settingsRaw.sortInvestmentsBy
        : 'manual',
    showArchivedHoldings: Boolean(settingsRaw.showArchivedHoldings),
    maturityNotifications: Boolean(settingsRaw.maturityNotifications),
    lastBackupAt: safeNumber(settingsRaw.lastBackupAt, 0),
    backupReminderDismissedAt: safeNumber(settingsRaw.backupReminderDismissedAt, 0),
  };

  if (Array.isArray(raw.categories) && raw.categories.length > 0) {
    const parsedCats: Category[] = raw.categories
      .filter((c): c is Record<string, unknown> => Boolean(c && typeof c === 'object'))
      .map((c, idx) => ({
        id: typeof c.id === 'string' && c.id ? c.id : `cat_${idx}_${createUid()}`,
        name: typeof c.name === 'string' && c.name.trim() ? c.name.trim() : `Category ${idx + 1}`,
        icon: sanitizeIcon(c.icon, DEFAULT_ICON) ?? DEFAULT_ICON,
        order: safeNumber(c.order, idx),
      }));
    if (parsedCats.length > 0) {
      baseState.categories = parsedCats;
    }
  }

  const fallbackCatId = baseState.categories[0]?.id ?? 'cat_other';

  if (Array.isArray(raw.holdings)) {
    baseState.holdings = raw.holdings
      .filter((h): h is Record<string, unknown> => Boolean(h && typeof h === 'object'))
      .map((h, idx): Holding => {
        const curRaw = typeof h.currency === 'string' ? h.currency : baseCurrency;
        const currency: CurrencyCode = isSupportedCurrency(curRaw) ? curRaw : baseCurrency;
        const categoryId =
          typeof h.categoryId === 'string' && baseState.categories.some((c) => c.id === h.categoryId)
            ? h.categoryId
            : fallbackCatId;
        return {
          id: typeof h.id === 'string' && h.id ? h.id : `hold_${idx}_${createUid()}`,
          name: typeof h.name === 'string' && h.name.trim() ? h.name.trim() : `Investment ${idx + 1}`,
          categoryId,
          provider: typeof h.provider === 'string' && h.provider.trim() ? h.provider.trim() : undefined,
          currency,
          invested: Math.max(0, safeNumber(h.invested, 0)),
          value: Math.max(0, safeNumber(h.value, 0)),
          rate: safeNullableRate(h.rate),
          taxPct: h.taxPct !== undefined ? Math.max(0, Math.min(100, safeNumber(h.taxPct, 0))) : undefined,
          recurringMonthly:
            h.recurringMonthly !== undefined ? Math.max(0, safeNumber(h.recurringMonthly, 0)) : undefined,
          lastRecurringMonth: typeof h.lastRecurringMonth === 'string' ? h.lastRecurringMonth : undefined,
          maturityDate: safeDate(h.maturityDate, '') || undefined,
          icon: sanitizeIcon(h.icon),
          pinned: Boolean(h.pinned),
          archived: Boolean(h.archived),
          order: safeNumber(h.order, idx),
          createdAt: safeNumber(h.createdAt, Date.now()),
          updatedAt: safeNumber(h.updatedAt, Date.now()),
        };
      });
  }

  if (Array.isArray(raw.transactions)) {
    baseState.transactions = raw.transactions
      .filter((t): t is Record<string, unknown> => Boolean(t && typeof t === 'object'))
      .map((t): Transaction => {
        const kind: TransactionKind =
          t.kind === 'wd' || t.kind === 'int' || t.kind === 'val' ? t.kind : 'dep';
        return {
          id: typeof t.id === 'string' && t.id ? t.id : createUid(),
          holdingId: typeof t.holdingId === 'string' ? t.holdingId : '',
          date: safeDate(t.date, todayIso()),
          kind,
          amount: safeNumber(t.amount, 0),
          note: typeof t.note === 'string' ? t.note : '',
          fxRate: t.fxRate !== undefined ? safeNumber(t.fxRate, 1) : undefined,
          baseAmount: t.baseAmount !== undefined ? safeNumber(t.baseAmount, 0) : undefined,
          feePct: t.feePct !== undefined ? safeNumber(t.feePct, 0) : undefined,
          prevValue: t.prevValue !== undefined ? safeNumber(t.prevValue, 0) : undefined,
          prevInvested: t.prevInvested !== undefined ? safeNumber(t.prevInvested, 0) : undefined,
          createdAt: safeNumber(t.createdAt, Date.now()),
        };
      })
      .filter((t) => Boolean(t.holdingId));
  }

  if (Array.isArray(raw.plans)) {
    baseState.plans = raw.plans
      .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === 'object'))
      .map((p, idx): SavingsPlan => {
        const curRaw = typeof p.currency === 'string' ? p.currency : baseCurrency;
        const currency: CurrencyCode = isSupportedCurrency(curRaw) ? curRaw : baseCurrency;
        return {
          id: typeof p.id === 'string' && p.id ? p.id : `plan_${idx}_${createUid()}`,
          name: typeof p.name === 'string' && p.name.trim() ? p.name.trim() : `Goal ${idx + 1}`,
          currency,
          target: Math.max(0, safeNumber(p.target, 0)),
          date: safeDate(p.date, ''),
          saved: Math.max(0, safeNumber(p.saved, 0)),
          monthly: Math.max(0, safeNumber(p.monthly, 0)),
          rate: Math.max(0, safeNumber(p.rate, 3)),
          linkedHoldingIds: Array.isArray(p.linkedHoldingIds)
            ? p.linkedHoldingIds.filter((id): id is string => typeof id === 'string')
            : [],
          icon: sanitizeIcon(p.icon),
          createdAt: safeNumber(p.createdAt, Date.now()),
          updatedAt: safeNumber(p.updatedAt, Date.now()),
        };
      });
  }

  if (raw.projection && typeof raw.projection === 'object') {
    const p = raw.projection as Record<string, unknown>;
    baseState.projection = {
      mode: p.mode === 'custom' ? 'custom' : 'inv',
      start: Math.max(0, safeNumber(p.start, 0)),
      monthly: Math.max(0, safeNumber(p.monthly, 5000)),
      rate: Math.max(0, safeNumber(p.rate, 6)),
      years: Math.max(1, Math.min(60, Math.round(safeNumber(p.years, 20)) || 20)),
      fxDriftPct: safeNumber(p.fxDriftPct, 0),
      inflationPct: Math.max(0, safeNumber(p.inflationPct, 3.5)),
      useInflation: Boolean(p.useInflation),
      useAfterTax: Boolean(p.useAfterTax),
      scenarios: Array.isArray(p.scenarios)
        ? p.scenarios
            .filter((s): s is ProjectionConfig['scenarios'][number] => Boolean(s && typeof s === 'object' && typeof s.name === 'string'))
            .slice(0, 12)
        : [],
    };
  }

  if (raw.rates && typeof raw.rates === 'object') {
    const r = raw.rates as Record<string, unknown>;
    const ratesBase: CurrencyCode = isSupportedCurrency(String(r.base))
      ? (String(r.base) as CurrencyCode)
      : baseCurrency;
    const defaults = buildDefaultRatesToBase(ratesBase);
    const mergedRates: Record<string, number> = { ...defaults };
    if (r.rates && typeof r.rates === 'object') {
      for (const [k, v] of Object.entries(r.rates as Record<string, unknown>)) {
        const n = safeNumber(v, 0);
        if (n > 0) mergedRates[k] = n;
      }
    }
    const manualOverrides: Record<string, number> = {};
    if (r.manualOverrides && typeof r.manualOverrides === 'object') {
      for (const [k, v] of Object.entries(r.manualOverrides as Record<string, unknown>)) {
        const n = safeNumber(v, 0);
        if (n > 0) manualOverrides[k] = n;
      }
    }
    baseState.rates = {
      base: ratesBase,
      rates: mergedRates,
      manualOverrides,
      lastFetchedAt: safeNumber(r.lastFetchedAt, 0),
      providerName: typeof r.providerName === 'string' ? r.providerName : 'Offline defaults',
      sourceNotice: typeof r.sourceNotice === 'string' ? r.sourceNotice : undefined,
    };
  }

  if (Array.isArray(raw.snapshots)) {
    baseState.snapshots = raw.snapshots
      .filter((s): s is ValueSnapshot => Boolean(s && typeof s === 'object' && typeof s.date === 'string'))
      .map((s) => ({
        date: s.date,
        totalBaseValue: safeNumber(s.totalBaseValue, 0),
        totalBaseInvested: safeNumber(s.totalBaseInvested, 0),
        timestamp: safeNumber(s.timestamp, Date.now()),
      }))
      .slice(-120);
  }

  if (raw.pin && typeof raw.pin === 'object') {
    const pin = raw.pin as Record<string, unknown>;
    if (pin.enabled && typeof pin.hashHex === 'string' && typeof pin.saltHex === 'string' && pin.hashHex && pin.saltHex) {
      baseState.pin = {
        enabled: true,
        saltHex: pin.saltHex,
        hashHex: pin.hashHex,
        autoLockMinutes: Math.max(0, safeNumber(pin.autoLockMinutes, 2)),
      };
    }
  }

  baseState.updatedAt = safeNumber(raw.updatedAt, Date.now());
  return baseState;
}

/**
 * Entry point for parsing & migrating ANY backup JSON string (v1 or v2).
 * Throws an explicit user-friendly Error if the payload is invalid.
 */
export function parseAndMigrateBackup(jsonText: string): { state: AppState; migratedFromVersion: 1 | 2 } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText.trim());
  } catch {
    throw new Error('That text is not valid JSON.');
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Backup data must be a JSON object.');
  }
  const obj = parsed as Record<string, unknown>;

  if (obj.schemaVersion === 2 && (Array.isArray(obj.holdings) || Array.isArray(obj.plans))) {
    return {
      state: normalizeV2State(obj),
      migratedFromVersion: 2,
    };
  }

  // Legacy v1 shape check
  if (Array.isArray(obj.inv) || Array.isArray(obj.plans) || typeof obj.cur === 'string') {
    return {
      state: migrateV1ToV2(obj as LegacyV1Backup),
      migratedFromVersion: 1,
    };
  }

  throw new Error('Unrecognized backup format. Expected a My Money v1 or v2 JSON backup.');
}
