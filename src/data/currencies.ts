import type { CurrencyCode } from '../types/finance';

export interface CurrencyMeta {
  code: CurrencyCode;
  name: string;
  symbol: string;
  decimals: number;
  /** Default units per 1 USD (used offline before first rate fetch, converted cleanly to any base) */
  approxPerUsd: number;
}

export const CURRENCIES: CurrencyMeta[] = [
  { code: 'PHP', name: 'Philippine peso', symbol: '₱', decimals: 2, approxPerUsd: 57.5 },
  { code: 'USD', name: 'US dollar', symbol: '$', decimals: 2, approxPerUsd: 1.0 },
  { code: 'EUR', name: 'Euro', symbol: '€', decimals: 2, approxPerUsd: 0.92 },
  { code: 'GBP', name: 'British pound', symbol: '£', decimals: 2, approxPerUsd: 0.78 },
  { code: 'JPY', name: 'Japanese yen', symbol: '¥', decimals: 0, approxPerUsd: 152.0 },
  { code: 'SGD', name: 'Singapore dollar', symbol: 'S$', decimals: 2, approxPerUsd: 1.34 },
  { code: 'AUD', name: 'Australian dollar', symbol: 'A$', decimals: 2, approxPerUsd: 1.53 },
  { code: 'CAD', name: 'Canadian dollar', symbol: 'C$', decimals: 2, approxPerUsd: 1.38 },
  { code: 'HKD', name: 'Hong Kong dollar', symbol: 'HK$', decimals: 2, approxPerUsd: 7.78 },
  { code: 'CNY', name: 'Chinese yuan', symbol: '¥', decimals: 2, approxPerUsd: 7.22 },
  { code: 'KRW', name: 'South Korean won', symbol: '₩', decimals: 0, approxPerUsd: 1380.0 },
  { code: 'TWD', name: 'New Taiwan dollar', symbol: 'NT$', decimals: 0, approxPerUsd: 32.3 },
  { code: 'THB', name: 'Thai baht', symbol: '฿', decimals: 2, approxPerUsd: 34.8 },
  { code: 'MYR', name: 'Malaysian ringgit', symbol: 'RM', decimals: 2, approxPerUsd: 4.45 },
  { code: 'IDR', name: 'Indonesian rupiah', symbol: 'Rp', decimals: 0, approxPerUsd: 15800.0 },
  { code: 'VND', name: 'Vietnamese dong', symbol: '₫', decimals: 0, approxPerUsd: 25300.0 },
  { code: 'INR', name: 'Indian rupee', symbol: '₹', decimals: 2, approxPerUsd: 84.5 },
  { code: 'CHF', name: 'Swiss franc', symbol: 'CHF', decimals: 2, approxPerUsd: 0.88 },
  { code: 'NZD', name: 'New Zealand dollar', symbol: 'NZ$', decimals: 2, approxPerUsd: 1.67 },
  { code: 'SEK', name: 'Swedish krona', symbol: 'kr', decimals: 2, approxPerUsd: 10.7 },
  { code: 'NOK', name: 'Norwegian krone', symbol: 'kr', decimals: 2, approxPerUsd: 10.9 },
  { code: 'DKK', name: 'Danish krone', symbol: 'kr', decimals: 2, approxPerUsd: 6.86 },
  { code: 'AED', name: 'UAE dirham', symbol: 'AED', decimals: 2, approxPerUsd: 3.6725 },
  { code: 'SAR', name: 'Saudi riyal', symbol: 'SAR', decimals: 2, approxPerUsd: 3.75 },
  { code: 'QAR', name: 'Qatari riyal', symbol: 'QAR', decimals: 2, approxPerUsd: 3.64 },
  { code: 'ZAR', name: 'South African rand', symbol: 'R', decimals: 2, approxPerUsd: 18.1 },
  { code: 'BRL', name: 'Brazilian real', symbol: 'R$', decimals: 2, approxPerUsd: 5.75 },
  { code: 'MXN', name: 'Mexican peso', symbol: 'MX$', decimals: 2, approxPerUsd: 20.1 },
  { code: 'PLN', name: 'Polish zloty', symbol: 'zł', decimals: 2, approxPerUsd: 4.02 },
  { code: 'TRY', name: 'Turkish lira', symbol: '₺', decimals: 2, approxPerUsd: 34.4 },
];

export const CURRENCY_MAP: Record<CurrencyCode, CurrencyMeta> = Object.fromEntries(
  CURRENCIES.map((c) => [c.code, c]),
) as Record<CurrencyCode, CurrencyMeta>;

export function isSupportedCurrency(code: string | undefined | null): code is CurrencyCode {
  return Boolean(code && code in CURRENCY_MAP);
}

/** Map legacy v1 symbols ('₱', '$', '€', '£', '¥') or ISO codes to CurrencyCode */
export function resolveLegacyCurrency(raw: string | undefined | null): CurrencyCode {
  if (!raw) return 'PHP';
  const trimmed = raw.trim().toUpperCase();
  if (isSupportedCurrency(trimmed)) return trimmed;
  switch (raw.trim()) {
    case '₱':
      return 'PHP';
    case '$':
      return 'USD';
    case '€':
      return 'EUR';
    case '£':
      return 'GBP';
    case '¥':
      return 'JPY';
    default:
      return 'PHP';
  }
}

/** Build offline default FX map: 1 foreign currency = X base currency */
export function buildDefaultRatesToBase(base: CurrencyCode): Record<string, number> {
  const basePerUsd = CURRENCY_MAP[base]?.approxPerUsd ?? 1;
  const out: Record<string, number> = {};
  for (const c of CURRENCIES) {
    // 1 unit of c in base = (basePerUsd / c.approxPerUsd)
    out[c.code] = c.code === base ? 1 : Number((basePerUsd / c.approxPerUsd).toFixed(6));
  }
  return out;
}

const formatterCache = new Map<string, Intl.NumberFormat>();

function getFormatter(code: CurrencyCode, compact = false, maxDecimals?: number): Intl.NumberFormat {
  const meta = CURRENCY_MAP[code] || CURRENCY_MAP.PHP;
  const decimals = maxDecimals !== undefined ? maxDecimals : meta.decimals;
  const key = `${code}|${compact ? 1 : 0}|${decimals}`;
  let fmt = formatterCache.get(key);
  if (!fmt) {
    try {
      fmt = new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: code,
        currencyDisplay: 'narrowSymbol',
        notation: compact ? 'compact' : 'standard',
        minimumFractionDigits: compact ? 0 : decimals,
        maximumFractionDigits: compact ? 1 : decimals,
      });
    } catch {
      fmt = new Intl.NumberFormat('en-US', {
        minimumFractionDigits: compact ? 0 : decimals,
        maximumFractionDigits: compact ? 1 : decimals,
      });
    }
    formatterCache.set(key, fmt);
  }
  return fmt;
}

export function formatMoney(
  amount: number,
  currency: CurrencyCode,
  options?: { masked?: boolean; compact?: boolean; decimals?: number; signed?: boolean },
): string {
  if (options?.masked) {
    const sym = CURRENCY_MAP[currency]?.symbol ?? currency;
    return `${sym} ••••`;
  }
  const safe = Number.isFinite(amount) ? amount : 0;
  const abs = Math.abs(safe);
  const formatted = getFormatter(currency, Boolean(options?.compact), options?.decimals).format(abs);
  if (safe < -0.0001) return `−${formatted}`;
  if (options?.signed && safe > 0.0001) return `+${formatted}`;
  return formatted;
}

export function formatNumberInputWithCommas(raw: string): string {
  const cleaned = raw.replace(/[^0-9.]/g, '');
  if (!cleaned) return '';
  const parts = cleaned.split('.');
  const intPart = parts[0].replace(/^0+(?=\d)/, '');
  const withCommas = (intPart || '0').replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  if (parts.length > 1) {
    return `${withCommas}.${parts.slice(1).join('')}`;
  }
  return withCommas;
}

export function parseNumericInput(raw: string): number {
  const cleaned = raw.replace(/,/g, '').trim();
  const n = parseFloat(cleaned);
  return Number.isFinite(n) ? n : 0;
}
