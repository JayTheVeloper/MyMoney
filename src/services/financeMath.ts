import type {
  AppState,
  CurrencyCode,
  Holding,
  ProjectionConfig,
  RatesCache,
  SavingsPlan,
  Transaction,
} from '../types/finance';
import { convertCurrency, getEffectiveRate } from './ratesProvider';

export interface HoldingValuation {
  holding: Holding;
  nativeInvested: number;
  nativeValue: number;
  nativeGain: number;
  nativeGainPct: number;
  baseInvested: number;
  baseValue: number;
  baseGain: number;
  baseGainPct: number;
  /** True when some or all invested principal lacked stored fxRate and used current FX rate */
  baseGainApprox: boolean;
  /** Net after-tax annual rate in % */
  effectiveAnnualRate: number;
  estimatedYearlyInterestBase: number;
  estimatedYearlyInterestNative: number;
}

/**
 * Computes native and base valuations for a holding.
 * For FX-adjusted base gain:
 * - Deposits/withdrawals with stored `fxRate` track exact base cost basis.
 * - Remaining principal without transaction `fxRate` falls back to current FX rate and marks `baseGainApprox = true`.
 */
export function evaluateHolding(
  holding: Holding,
  transactions: Transaction[],
  rates: RatesCache,
  baseCurrency: CurrencyCode,
  fallbackRate = 0,
  useAfterTax = false,
): HoldingValuation {
  const currentFx = getEffectiveRate(rates, holding.currency); // 1 holding cur = currentFx base
  const nativeInvested = Math.max(0, holding.invested);
  const nativeValue = Math.max(0, holding.value);
  const nativeGain = nativeValue - nativeInvested;
  const nativeGainPct = nativeInvested > 0 ? (nativeGain / nativeInvested) * 100 : 0;

  let trackedNativeCost = 0;
  let trackedBaseCost = 0;
  let hasUntrackedTx = false;

  if (holding.currency !== baseCurrency) {
    const hTx = transactions.filter((t) => t.holdingId === holding.id && (t.kind === 'dep' || t.kind === 'wd'));
    for (const tx of hTx) {
      const sign = tx.kind === 'dep' ? 1 : -1;
      if (tx.fxRate && tx.fxRate > 0) {
        trackedNativeCost += sign * tx.amount;
        trackedBaseCost += sign * (tx.baseAmount ?? tx.amount * tx.fxRate);
      } else {
        hasUntrackedTx = true;
      }
    }
  }

  let baseInvested: number;
  let baseGainApprox = false;

  if (holding.currency === baseCurrency) {
    baseInvested = nativeInvested;
  } else if (trackedNativeCost > 0 && Math.abs(trackedNativeCost - nativeInvested) < 0.01 && !hasUntrackedTx) {
    baseInvested = Math.max(0, trackedBaseCost);
  } else if (trackedNativeCost > 0) {
    const remainingNative = Math.max(0, nativeInvested - Math.max(0, trackedNativeCost));
    baseInvested = Math.max(0, trackedBaseCost) + remainingNative * currentFx;
    baseGainApprox = remainingNative > 0.01 || hasUntrackedTx;
  } else {
    baseInvested = nativeInvested * currentFx;
    baseGainApprox = nativeInvested > 0;
  }

  const baseValue = nativeValue * currentFx;
  const baseGain = baseValue - baseInvested;
  const baseGainPct = baseInvested > 0 ? (baseGain / baseInvested) * 100 : 0;

  const rawRate = holding.rate === null || holding.rate === undefined ? fallbackRate : holding.rate;
  const taxFactor = useAfterTax && holding.taxPct ? Math.max(0, 1 - holding.taxPct / 100) : 1;
  const effectiveAnnualRate = Math.max(0, rawRate) * taxFactor;

  const estimatedYearlyInterestNative =
    holding.rate !== null && holding.rate !== undefined
      ? nativeValue * ((Math.max(0, holding.rate) * taxFactor) / 100)
      : 0;
  const estimatedYearlyInterestBase = estimatedYearlyInterestNative * currentFx;

  return {
    holding,
    nativeInvested,
    nativeValue,
    nativeGain,
    nativeGainPct,
    baseInvested,
    baseValue,
    baseGain,
    baseGainPct,
    baseGainApprox,
    effectiveAnnualRate,
    estimatedYearlyInterestBase,
    estimatedYearlyInterestNative,
  };
}

export interface PortfolioSummary {
  totalBaseInvested: number;
  totalBaseValue: number;
  totalBaseGain: number;
  totalBaseGainPct: number;
  hasApproxBaseGain: boolean;
  yearlyInterestBase: number;
  valuations: HoldingValuation[];
}

export function evaluatePortfolio(state: AppState, includeArchived = false): PortfolioSummary {
  const active = includeArchived ? state.holdings : state.holdings.filter((h) => !h.archived);
  const valuations = active.map((h) =>
    evaluateHolding(
      h,
      state.transactions,
      state.rates,
      state.settings.baseCurrency,
      0,
      state.projection.useAfterTax,
    ),
  );
  const totalBaseInvested = valuations.reduce((s, v) => s + v.baseInvested, 0);
  const totalBaseValue = valuations.reduce((s, v) => s + v.baseValue, 0);
  const totalBaseGain = totalBaseValue - totalBaseInvested;
  const totalBaseGainPct = totalBaseInvested > 0 ? (totalBaseGain / totalBaseInvested) * 100 : 0;
  const hasApproxBaseGain = valuations.some((v) => v.baseGainApprox);
  const yearlyInterestBase = valuations.reduce((s, v) => s + v.estimatedYearlyInterestBase, 0);

  return {
    totalBaseInvested,
    totalBaseValue,
    totalBaseGain,
    totalBaseGainPct,
    hasApproxBaseGain,
    yearlyInterestBase,
    valuations,
  };
}

export interface ProjectionItemResult {
  id: string;
  name: string;
  currency: CurrencyCode;
  rate: number;
  startNative: number;
  endNative: number;
  startBase: number;
  endBase: number;
}

export interface ProjectionRunResult {
  points: number[];
  finalBalance: number;
  totalContributed: number;
  interestEarned: number;
  newSavingsBalance: number;
  items: ProjectionItemResult[];
}

/**
 * Multi-currency projection:
 * Each holding grows monthly in its OWN currency at its own (optional after-tax) rate,
 * then converts to base currency with optional annual FX drift applied to foreign holdings.
 * Optional inflation deflation turns nominal future values into today's purchasing power.
 */
export function runProjection(
  holdings: Holding[],
  config: ProjectionConfig,
  rates: RatesCache,
  baseCurrency: CurrencyCode,
  rateShiftPoints = 0,
): ProjectionRunResult {
  const years = Math.max(1, Math.min(60, Math.round(config.years) || 1));
  const months = years * 12;
  const monthlyFxFactor = Math.pow(1 + (config.fxDriftPct || 0) / 100, 1 / 12);
  const inflationFactor = config.useInflation ? Math.pow(1 + Math.max(0, config.inflationPct) / 100, 1 / 12) : 1;

  const activeHoldings = holdings.filter((h) => !h.archived);

  interface SimItem {
    id: string;
    name: string;
    currency: CurrencyCode;
    nativeBal: number;
    startNative: number;
    startBase: number;
    fxRateNow: number;
    appliedAnnualRate: number;
    monthlyRate: number;
  }

  const simItems: SimItem[] =
    config.mode === 'inv'
      ? activeHoldings.map((h) => {
          const baseRate = h.rate === null || h.rate === undefined ? config.rate : h.rate;
          const taxMul = config.useAfterTax && h.taxPct ? Math.max(0, 1 - h.taxPct / 100) : 1;
          const adjRate = Math.max(0, baseRate * taxMul + rateShiftPoints);
          const fx = getEffectiveRate(rates, h.currency);
          return {
            id: h.id,
            name: h.name,
            currency: h.currency,
            nativeBal: Math.max(0, h.value),
            startNative: Math.max(0, h.value),
            startBase: Math.max(0, h.value) * fx,
            fxRateNow: fx,
            appliedAnnualRate: adjRate,
            monthlyRate: adjRate / 1200,
          };
        })
      : [
          {
            id: 'custom',
            name: 'Starting amount',
            currency: baseCurrency,
            nativeBal: Math.max(0, config.start),
            startNative: Math.max(0, config.start),
            startBase: Math.max(0, config.start),
            fxRateNow: 1,
            appliedAnnualRate: Math.max(0, config.rate + rateShiftPoints),
            monthlyRate: Math.max(0, config.rate + rateShiftPoints) / 1200,
          },
        ];

  const newSavingsMonthlyRate = Math.max(0, config.rate + rateShiftPoints) / 1200;
  let newSavingsBal = 0;

  const startTotal = simItems.reduce((s, x) => s + x.startBase, 0);
  const points: number[] = [startTotal];

  for (let m = 1; m <= months; m++) {
    for (const item of simItems) {
      item.nativeBal *= 1 + item.monthlyRate;
      if (item.currency !== baseCurrency) {
        item.fxRateNow *= monthlyFxFactor;
      }
    }
    newSavingsBal = newSavingsBal * (1 + newSavingsMonthlyRate) + Math.max(0, config.monthly);

    if (m % 12 === 0) {
      const deflator = Math.pow(inflationFactor, m);
      const nominalTotal =
        simItems.reduce((s, item) => s + item.nativeBal * item.fxRateNow, 0) + newSavingsBal;
      points.push(nominalTotal / deflator);
    }
  }

  const endDeflator = Math.pow(inflationFactor, months);
  const finalBalance = points[points.length - 1];
  const totalContributed = startTotal + Math.max(0, config.monthly) * months;
  const interestEarned = finalBalance - totalContributed;

  return {
    points,
    finalBalance,
    totalContributed,
    interestEarned,
    newSavingsBalance: newSavingsBal / endDeflator,
    items: simItems.map((item) => ({
      id: item.id,
      name: item.name,
      currency: item.currency,
      rate: item.appliedAnnualRate,
      startNative: item.startNative,
      endNative: item.nativeBal / endDeflator,
      startBase: item.startBase,
      endBase: (item.nativeBal * item.fxRateNow) / endDeflator,
    })),
  };
}

/** Reverse target calculator: compute monthly contribution needed to reach `targetBase` */
export function solveMonthlyNeeded(
  startBase: number,
  targetBase: number,
  annualRatePct: number,
  years: number,
): number {
  const n = Math.max(1, Math.round(years * 12));
  const r = Math.max(0, annualRatePct) / 1200;
  const grow = Math.pow(1 + r, n);
  const gap = targetBase - startBase * grow;
  if (gap <= 0) return 0;
  if (r === 0) return gap / n;
  return (gap * r) / (grow - 1);
}

/** Reverse target calculator: compute years needed given a monthly deposit */
export function solveYearsToTarget(
  startBase: number,
  monthlyBase: number,
  annualRatePct: number,
  targetBase: number,
): { reachable: boolean; years: number; months: number } {
  if (startBase >= targetBase) return { reachable: true, years: 0, months: 0 };
  const r = Math.max(0, annualRatePct) / 1200;
  if (monthlyBase <= 0 && r <= 0) return { reachable: false, years: 0, months: 0 };
  let bal = startBase;
  let m = 0;
  while (bal < targetBase && m < 1200) {
    bal = bal * (1 + r) + Math.max(0, monthlyBase);
    m++;
  }
  return {
    reachable: bal >= targetBase,
    years: Number((m / 12).toFixed(1)),
    months: m,
  };
}

export interface PlanEvaluation {
  linkedSavedInPlanCurrency: number;
  totalSavedInPlanCurrency: number;
  pct: number;
  monthsUntilTarget: number;
  monthlyNeeded: number;
  projectedMonths: number;
  reachable: boolean;
  goalReached: boolean;
  projectedDateLabel: string;
  targetDateLabel: string;
  onTrack: boolean;
}

export function evaluateSavingsPlan(
  plan: SavingsPlan,
  holdings: Holding[],
  rates: RatesCache,
): PlanEvaluation {
  const linkedHoldings = holdings.filter((h) => !h.archived && plan.linkedHoldingIds.includes(h.id));
  const linkedSavedInPlanCurrency = linkedHoldings.reduce(
    (sum, h) => sum + convertCurrency(h.value, h.currency, plan.currency, rates),
    0,
  );
  const totalSaved = Math.max(0, plan.saved) + linkedSavedInPlanCurrency;
  const target = Math.max(0, plan.target);
  const pct = target > 0 ? Math.min(100, (totalSaved / target) * 100) : 0;

  const now = new Date();
  let monthsUntilTarget = 0;
  let targetDateLabel = '';
  if (plan.date) {
    const parsed = new Date(plan.date + 'T00:00:00');
    if (!Number.isNaN(parsed.getTime())) {
      monthsUntilTarget = Math.max(
        0,
        (parsed.getFullYear() - now.getFullYear()) * 12 + (parsed.getMonth() - now.getMonth()),
      );
      targetDateLabel = parsed.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
    }
  }

  const r = Math.max(0, plan.rate) / 1200;
  const grow = Math.pow(1 + r, monthsUntilTarget);
  const gap = target - totalSaved * grow;
  const monthlyNeeded =
    gap <= 0
      ? 0
      : monthsUntilTarget === 0
        ? gap
        : r > 0
          ? (gap * r) / (grow - 1)
          : gap / monthsUntilTarget;

  let b = totalSaved;
  let m = 0;
  const monthly = Math.max(0, plan.monthly);
  while (b < target && m < 1200 && (monthly > 0 || r > 0)) {
    b = b * (1 + r) + monthly;
    m++;
  }
  const reachable = b >= target;
  const goalReached = target > 0 && totalSaved >= target;
  const projectedDateLabel = new Date(now.getFullYear(), now.getMonth() + m, 1).toLocaleDateString(
    'en-US',
    { month: 'short', year: 'numeric' },
  );
  const onTrack = goalReached || (reachable && (!plan.date || m <= monthsUntilTarget));

  return {
    linkedSavedInPlanCurrency,
    totalSavedInPlanCurrency: totalSaved,
    pct,
    monthsUntilTarget,
    monthlyNeeded,
    projectedMonths: m,
    reachable,
    goalReached,
    projectedDateLabel,
    targetDateLabel,
    onTrack,
  };
}

export function buildTransactionsCsv(state: AppState): string {
  const escCsv = (val: string | number | undefined) => {
    const s = String(val ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const header = ['Date', 'Investment', 'Kind', 'Amount', 'Currency', 'FX Rate', 'Base Amount', 'Base Currency', 'Fee %', 'Note'].join(',');
  const rows = state.transactions
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((tx) => {
      const h = state.holdings.find((x) => x.id === tx.holdingId);
      const kindLabel =
        tx.kind === 'dep'
          ? 'Deposit'
          : tx.kind === 'wd'
            ? 'Withdrawal'
            : tx.kind === 'int'
              ? 'Interest earned'
              : 'Value update';
      return [
        escCsv(tx.date),
        escCsv(h?.name ?? '(Deleted)'),
        escCsv(kindLabel),
        escCsv(tx.amount),
        escCsv(h?.currency ?? state.settings.baseCurrency),
        escCsv(tx.fxRate ?? ''),
        escCsv(tx.baseAmount ?? ''),
        escCsv(state.settings.baseCurrency),
        escCsv(tx.feePct ?? ''),
        escCsv(tx.note),
      ].join(',');
    });
  return [header, ...rows].join('\n');
}
