import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Share } from '@capacitor/share';
import { StatusBar, Style } from '@capacitor/status-bar';
import type { Holding } from '../types/finance';

export function isNativeCapacitor(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export async function syncNativeStatusBar(isDark: boolean): Promise<void> {
  if (!isNativeCapacitor()) return;
  try {
    await StatusBar.setStyle({ style: isDark ? Style.Dark : Style.Light });
    await StatusBar.setBackgroundColor({ color: isDark ? '#0f161d' : '#eef1f5' });
  } catch {
    // Ignore on unsupported platforms
  }
}

/**
 * Registers hardware Android back button listeners (Capacitor + host WebView fallback event).
 * Handler returns `true` if back navigation was consumed internally (e.g., closed modal/sheet/subview).
 */
export function registerBackButtonHandler(onBack: () => boolean): () => void {
  let capHandle: { remove: () => Promise<void> } | null = null;
  let removed = false;

  if (isNativeCapacitor()) {
    CapApp.addListener('backButton', ({ canGoBack }) => {
      const handled = onBack();
      if (!handled && !canGoBack) {
        CapApp.exitApp().catch(() => undefined);
      }
    })
      .then((handle) => {
        if (removed) {
          handle.remove().catch(() => undefined);
        } else {
          capHandle = handle;
        }
      })
      .catch(() => undefined);
  }

  const domListener = (e: Event) => {
    const handled = onBack();
    if (handled) {
      e.preventDefault();
    }
  };
  window.addEventListener('android-back', domListener);

  return () => {
    removed = true;
    window.removeEventListener('android-back', domListener);
    if (capHandle) {
      capHandle.remove().catch(() => undefined);
    }
  };
}

/**
 * Shares or downloads a text file (JSON backup or CSV export).
 * Uses Capacitor Filesystem + Share on Android, and Blob download / Web Share on browser.
 */
export async function exportTextFile(
  filename: string,
  content: string,
  mimeType: string,
  title: string,
): Promise<{ shared: boolean; message: string }> {
  if (isNativeCapacitor()) {
    try {
      const writeResult = await Filesystem.writeFile({
        path: filename,
        data: content,
        directory: Directory.Cache,
        encoding: Encoding.UTF8,
      });
      await Share.share({
        title,
        text: title,
        url: writeResult.uri,
        dialogTitle: title,
      });
      return { shared: true, message: `Shared ${filename}` };
    } catch {
      // Try Documents directory fallback
      try {
        await Filesystem.writeFile({
          path: filename,
          data: content,
          directory: Directory.Documents,
          encoding: Encoding.UTF8,
        });
        return { shared: false, message: `Saved ${filename} to Documents` };
      } catch {
        // Fall through to browser download
      }
    }
  }

  // Browser / embedded WebView fallback
  try {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    return { shared: false, message: `Downloaded ${filename}` };
  } catch {
    return { shared: false, message: 'Could not export file on this device.' };
  }
}

export async function scheduleMaturityNotifications(
  holdings: Holding[],
  enabled: boolean,
): Promise<{ granted: boolean; scheduledCount: number }> {
  if (!isNativeCapacitor()) {
    return { granted: false, scheduledCount: 0 };
  }
  try {
    const pending = await LocalNotifications.getPending();
    if (pending.notifications.length > 0) {
      await LocalNotifications.cancel({ notifications: pending.notifications });
    }
    if (!enabled) return { granted: true, scheduledCount: 0 };

    const perm = await LocalNotifications.requestPermissions();
    if (perm.display !== 'granted') {
      return { granted: false, scheduledCount: 0 };
    }

    const now = Date.now();
    const notifications = holdings
      .filter((h) => !h.archived && h.maturityDate)
      .flatMap((h, idx) => {
        const matDate = new Date(`${h.maturityDate}T09:00:00`);
        if (Number.isNaN(matDate.getTime())) return [];
        const weekBefore = new Date(matDate.getTime() - 7 * 86400000);
        const list = [];
        if (weekBefore.getTime() > now) {
          list.push({
            id: 1000 + idx * 2,
            title: `${h.name} matures in 7 days`,
            body: `Maturity date: ${h.maturityDate}`,
            schedule: { at: weekBefore },
          });
        }
        if (matDate.getTime() > now) {
          list.push({
            id: 1000 + idx * 2 + 1,
            title: `${h.name} matures today`,
            body: `Check your time deposit / bond options in My Money.`,
            schedule: { at: matDate },
          });
        }
        return list;
      });

    if (notifications.length > 0) {
      await LocalNotifications.schedule({ notifications });
    }
    return { granted: true, scheduledCount: notifications.length };
  } catch {
    return { granted: false, scheduledCount: 0 };
  }
}
