import { buildDefaultRatesToBase, CURRENCIES, isSupportedCurrency } from '../data/currencies';
import type { CurrencyCode, RatesCache } from '../types/finance';

export interface RatesFetchResult {
  /** 1 unit of foreign currency = X units of base currency */
  ratesToBase: Record<string, number>;
  fetchedAt: number;
  providerName: string;
  sourceNotice?: string;
}

/** Swappable FX rates provider contract */
export interface RatesProvider {
  readonly name: string;
  fetchRates(base: CurrencyCode): Promise<RatesFetchResult>;
}

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Primary keyless provider: ExchangeRate-API Open Access
 * Endpoint: https://open.er-api.com/v6/latest/{BASE}
 * Returns rates in format: 1 BASE = R[QUOTE] QUOTE
 * So 1 QUOTE in BASE = 1 / R[QUOTE].
 */
export class OpenErApiProvider implements RatesProvider {
  readonly name = 'ExchangeRate-API (open)';

  async fetchRates(base: CurrencyCode): Promise<RatesFetchResult> {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch(`https://open.er-api.com/v6/latest/${encodeURIComponent(base)}`, {
        signal: controller.signal,
        cache: 'no-store',
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as {
        result?: string;
        rates?: Record<string, number>;
        time_last_update_unix?: number;
      };
      if (data.result !== 'success' || !data.rates) {
        throw new Error('Unexpected FX response');
      }
      const ratesToBase: Record<string, number> = {};
      for (const c of CURRENCIES) {
        if (c.code === base) {
          ratesToBase[c.code] = 1;
        } else {
          const perBase = data.rates[c.code];
          if (typeof perBase === 'number' && perBase > 0) {
            ratesToBase[c.code] = Number((1 / perBase).toFixed(6));
          }
        }
      }
      return {
        ratesToBase,
        fetchedAt: Date.now(),
        providerName: this.name,
        sourceNotice: 'Rates by ExchangeRate-API (https://www.exchangerate-api.com)',
      };
    } finally {
      window.clearTimeout(timer);
    }
  }
}

/**
 * Secondary keyless fallback provider: Frankfurter v2 (ECB reference rates)
 * Endpoint: https://api.frankfurter.dev/v2/rates?base={BASE}
 * Returns array: [{ base, quote, rate, date }] where 1 BASE = rate QUOTE.
 */
export class FrankfurterProvider implements RatesProvider {
  readonly name = 'Frankfurter (ECB)';

  async fetchRates(base: CurrencyCode): Promise<RatesFetchResult> {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch(`https://api.frankfurter.dev/v2/rates?base=${encodeURIComponent(base)}`, {
        signal: controller.signal,
        cache: 'no-store',
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const items = (await res.json()) as Array<{ base?: string; quote?: string; rate?: number }>;
      if (!Array.isArray(items)) throw new Error('Invalid Frankfurter payload');
      const defaults = buildDefaultRatesToBase(base);
      const ratesToBase: Record<string, number> = { ...defaults, [base]: 1 };
      for (const row of items) {
        if (row.quote && isSupportedCurrency(row.quote) && typeof row.rate === 'number' && row.rate > 0) {
          ratesToBase[row.quote] = Number((1 / row.rate).toFixed(6));
        }
      }
      return {
        ratesToBase,
        fetchedAt: Date.now(),
        providerName: this.name,
        sourceNotice: 'ECB reference rates via Frankfurter.dev',
      };
    } finally {
      window.clearTimeout(timer);
    }
  }
}

const PROVIDERS: RatesProvider[] = [new OpenErApiProvider(), new FrankfurterProvider()];

export async function fetchLatestRates(base: CurrencyCode): Promise<RatesFetchResult> {
  let lastError: unknown = null;
  for (const provider of PROVIDERS) {
    try {
      return await provider.fetchRates(base);
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError ?? new Error('Unable to fetch exchange rates while offline.');
}

/**
 * Rebase existing cached rates (and manual overrides) cleanly when user changes base currency
 * without losing offline ratios or manual overrides.
 */
export function rebaseRatesCache(cache: RatesCache, newBase: CurrencyCode): RatesCache {
  if (cache.base === newBase) return cache;
  const oldBaseToNewBase = getEffectiveRate(cache, newBase); // 1 newBase = X oldBase
  const defaults = buildDefaultRatesToBase(newBase);
  const rebasedRates: Record<string, number> = { ...defaults };

  if (oldBaseToNewBase > 0) {
    for (const c of CURRENCIES) {
      if (c.code === newBase) {
        rebasedRates[c.code] = 1;
      } else {
        const oldRate = getEffectiveRate(cache, c.code); // 1 c = oldRate oldBase
        if (oldRate > 0) {
          rebasedRates[c.code] = Number((oldRate / oldBaseToNewBase).toFixed(6));
        }
      }
    }
  }

  return {
    ...cache,
    base: newBase,
    rates: rebasedRates,
    manualOverrides: {},
  };
}

/**
 * Returns 1 unit of `currency` expressed in `cache.base`.
 * Manual overrides take priority over fetched/shipped rates.
 */
export function getEffectiveRate(cache: RatesCache, currency: CurrencyCode): number {
  if (currency === cache.base) return 1;
  const manual = cache.manualOverrides[currency];
  if (typeof manual === 'number' && manual > 0) return manual;
  const fetched = cache.rates[currency];
  if (typeof fetched === 'number' && fetched > 0) return fetched;
  const fallback = buildDefaultRatesToBase(cache.base)[currency];
  return fallback && fallback > 0 ? fallback : 1;
}

/** Convert an amount from `fromCurrency` to `toCurrency` using `cache` */
export function convertCurrency(
  amount: number,
  fromCurrency: CurrencyCode,
  toCurrency: CurrencyCode,
  cache: RatesCache,
): number {
  if (!Number.isFinite(amount)) return 0;
  if (fromCurrency === toCurrency) return amount;
  const fromToBase = getEffectiveRate(cache, fromCurrency);
  const toToBase = getEffectiveRate(cache, toCurrency);
  if (toToBase <= 0) return amount;
  return (amount * fromToBase) / toToBase;
}

export function isRatesStale(cache: RatesCache, now = Date.now()): boolean {
  if (!cache.lastFetchedAt) return true;
  return now - cache.lastFetchedAt > ONE_DAY_MS;
}

export function shouldAutoRefreshRates(cache: RatesCache, now = Date.now()): boolean {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
  if (!cache.lastFetchedAt) return true;
  return now - cache.lastFetchedAt >= ONE_DAY_MS;
}

export function formatRatesFreshness(cache: RatesCache, now = Date.now()): string {
  if (!cache.lastFetchedAt) return 'Offline default rates';
  const diffMs = Math.max(0, now - cache.lastFetchedAt);
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Updated just now';
  if (mins < 60) return `Updated ${mins} m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `Updated ${hrs} h ago`;
  const days = Math.floor(hrs / 24);
  return `Stale · updated ${days} d ago`;
}
