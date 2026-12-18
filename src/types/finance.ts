export type CurrencyCode =
  | 'PHP' | 'USD' | 'EUR' | 'GBP' | 'JPY' | 'SGD' | 'AUD' | 'CAD' | 'HKD' | 'CNY'
  | 'KRW' | 'TWD' | 'THB' | 'MYR' | 'IDR' | 'VND' | 'INR' | 'CHF' | 'NZD' | 'SEK'
  | 'NOK' | 'DKK' | 'AED' | 'SAR' | 'QAR' | 'ZAR' | 'BRL' | 'MXN' | 'PLN' | 'TRY';

export type IconKind = 'svg' | 'emoji' | 'photo';

export interface IconSpec {
  kind: IconKind;
  /** SVG key, emoji glyph, or compressed local data URL (<=128px WebP/JPEG) */
  value: string;
  color: string;
}

export interface Category {
  id: string;
  name: string;
  icon: IconSpec;
  order: number;
}

export interface Holding {
  id: string;
  name: string;
  categoryId: string;
  provider?: string;
  currency: CurrencyCode;
  invested: number;
  value: number;
  /** Annual interest/growth % (null = unset / fallback to projection rate) */
  rate: number | null;
  /** Optional withholding tax % on interest (0-100) */
  taxPct?: number;
  /** Optional recurring monthly deposit in holding's native currency */
  recurringMonthly?: number;
  /** ISO date YYYY-MM-DD of last logged recurring deposit month (YYYY-MM) */
  lastRecurringMonth?: string;
  /** Optional maturity date YYYY-MM-DD for time deposits / bonds */
  maturityDate?: string;
  /** Custom icon overriding category default */
  icon?: IconSpec;
  pinned?: boolean;
  archived?: boolean;
  order: number;
  createdAt: number;
  updatedAt: number;
}

export type TransactionKind = 'dep' | 'wd' | 'int' | 'val';

export interface Transaction {
  id: string;
  holdingId: string;
  /** YYYY-MM-DD */
  date: string;
  kind: TransactionKind;
  /** Amount in holding's currency (for 'val', the delta value or new value tracked via prevValue) */
  amount: number;
  note: string;
  /** FX rate used at transaction time: 1 holding currency = fxRate base currency */
  fxRate?: number;
  /** Base currency equivalent at transaction time */
  baseAmount?: number;
  /** Optional conversion/transfer fee % */
  feePct?: number;
  /** Snapshot of previous holding value (used by 'val' to undo safely) */
  prevValue?: number;
  /** Snapshot of previous holding invested (used for exact undo) */
  prevInvested?: number;
  createdAt: number;
}

export interface SavingsPlan {
  id: string;
  name: string;
  currency: CurrencyCode;
  target: number;
  /** YYYY-MM-DD or '' */
  date: string;
  saved: number;
  monthly: number;
  rate: number;
  linkedHoldingIds: string[];
  icon?: IconSpec;
  createdAt: number;
  updatedAt: number;
}

export interface ProjectionScenario {
  id: string;
  name: string;
  mode: 'inv' | 'custom';
  start: number;
  monthly: number;
  rate: number;
  years: number;
  fxDriftPct: number;
  inflationPct: number;
  useInflation: boolean;
  useAfterTax: boolean;
  savedAt: number;
}

export interface ProjectionConfig {
  mode: 'inv' | 'custom';
  start: number;
  monthly: number;
  rate: number;
  years: number;
  fxDriftPct: number;
  inflationPct: number;
  useInflation: boolean;
  useAfterTax: boolean;
  scenarios: ProjectionScenario[];
}

export interface ValueSnapshot {
  /** YYYY-MM-DD */
  date: string;
  /** Total portfolio value in base currency at snapshot time */
  totalBaseValue: number;
  totalBaseInvested: number;
  timestamp: number;
}

export interface RatesCache {
  /** Base currency these rates were stored against */
  base: CurrencyCode;
  /** Map: 1 unit of foreign currency = X units of base currency */
  rates: Record<string, number>;
  /** Currency codes manually overridden by user */
  manualOverrides: Record<string, number>;
  /** Epoch ms when remote rates were last fetched (0 if shipped defaults only) */
  lastFetchedAt: number;
  providerName: string;
  sourceNotice?: string;
}

export type ThemeMode = 'system' | 'light' | 'dark';

export interface PinConfig {
  enabled: boolean;
  saltHex: string;
  hashHex: string;
  autoLockMinutes: number;
}

export interface AppSettings {
  baseCurrency: CurrencyCode;
  viewCurrency: CurrencyCode;
  useViewCurrency: boolean;
  showGainInBaseWithFx: boolean;
  theme: ThemeMode;
  privacyMode: boolean;
  groupInvestmentsBy: 'none' | 'category' | 'provider';
  sortInvestmentsBy: 'manual' | 'valueDesc' | 'gainDesc' | 'nameAsc';
  showArchivedHoldings: boolean;
  maturityNotifications: boolean;
  lastBackupAt: number;
  backupReminderDismissedAt: number;
}

export interface AppState {
  schemaVersion: 2;
  settings: AppSettings;
  categories: Category[];
  holdings: Holding[];
  transactions: Transaction[];
  plans: SavingsPlan[];
  projection: ProjectionConfig;
  rates: RatesCache;
  snapshots: ValueSnapshot[];
  pin: PinConfig;
  updatedAt: number;
}

/** Legacy v1 backup shape from original My Money HTML app */
export interface LegacyV1Backup {
  cur?: string;
  inv?: Array<{
    id?: string;
    name?: string;
    type?: string;
    inv?: number | string;
    val?: number | string;
    rate?: number | string | null;
  }>;
  tx?: Array<{
    id?: string;
    hid?: string;
    date?: string;
    kind?: string;
    amt?: number | string;
    note?: string;
  }>;
  plans?: Array<{
    name?: string;
    target?: number | string;
    date?: string;
    saved?: number | string;
    monthly?: number | string;
    rate?: number | string;
  }>;
  proj?: {
    mode?: string;
    start?: number | string;
    monthly?: number | string;
    rate?: number | string;
    years?: number | string;
  };
  updatedAt?: number;
}
