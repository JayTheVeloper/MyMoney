import { useMemo } from 'preact/hooks';
import { formatMoney } from '../data/currencies';
import { evaluatePortfolio, evaluateSavingsPlan } from '../services/financeMath';
import { convertCurrency, formatRatesFreshness, isRatesStale } from '../services/ratesProvider';
import type { AppState, CurrencyCode, Holding } from '../types/finance';
import { NetWorthHistoryChart } from '../components/Charts';
import { IconBadge, resolveIconSpec } from '../components/IconDisplay';

export function HomeTab(props: {
  state: AppState;
  displayCurrency: CurrencyCode;
  themeKey: string;
  onOpenHolding: (holding: Holding) => void;
  onLogRecurring: (holding: Holding) => void;
  onOpenAddHolding: () => void;
  onOpenQuickTx: () => void;
  onOpenBackup: () => void;
  onDismissBackupReminder: () => void;
  onGoTab: (tab: 'investments' | 'history' | 'projection' | 'plans' | 'settings') => void;
}) {
  const { state, displayCurrency } = props;
  const masked = state.settings.privacyMode;
  const baseCur = state.settings.baseCurrency;

  const summary = useMemo(() => evaluatePortfolio(state, false), [state]);

  const dispValue = convertCurrency(summary.totalBaseValue, baseCur, displayCurrency, state.rates);
  const dispInvested = convertCurrency(summary.totalBaseInvested, baseCur, displayCurrency, state.rates);
  const dispGain = convertCurrency(summary.totalBaseGain, baseCur, displayCurrency, state.rates);
  const dispInterest = convertCurrency(summary.yearlyInterestBase, baseCur, displayCurrency, state.rates);

  const currentYm = new Date().toISOString().slice(0, 7);
  const dueRecurring = useMemo(
    () =>
      state.holdings.filter(
        (h) => !h.archived && (h.recurringMonthly ?? 0) > 0 && h.lastRecurringMonth !== currentYm,
      ),
    [state.holdings, currentYm],
  );

  const upcomingMaturities = useMemo(() => {
    const now = Date.now();
    return state.holdings
      .filter((h) => !h.archived && h.maturityDate)
      .map((h) => {
        const diffDays = Math.ceil((new Date(`${h.maturityDate}T00:00:00`).getTime() - now) / 86400000);
        return { holding: h, diffDays };
      })
      .filter((x) => x.diffDays >= -7 && x.diffDays <= 60)
      .sort((a, b) => a.diffDays - b.diffDays);
  }, [state.holdings]);

  const topHoldings = useMemo(
    () =>
      summary.valuations
        .slice()
        .sort((a, b) => Number(Boolean(b.holding.pinned)) - Number(Boolean(a.holding.pinned)) || b.baseValue - a.baseValue)
        .slice(0, 4),
    [summary.valuations],
  );

  const chartPoints = useMemo(() => {
    return state.snapshots.slice(-18).map((s) => ({
      label: s.date.slice(5),
      value: convertCurrency(s.totalBaseValue, baseCur, displayCurrency, state.rates),
      invested: convertCurrency(s.totalBaseInvested, baseCur, displayCurrency, state.rates),
    }));
  }, [state.snapshots, baseCur, displayCurrency, state.rates]);

  const now = Date.now();
  const thirtyDays = 30 * 86400000;
  const needsBackupReminder =
    (state.holdings.length > 0 || state.plans.length > 0) &&
    now - state.settings.lastBackupAt > thirtyDays &&
    now - state.settings.backupReminderDismissedAt > 7 * 86400000;

  const staleFx = isRatesStale(state.rates);

  return (
    <div>
      <div class="hero-card">
        <div class="hero-label">
          <span>Net worth ({displayCurrency})</span>
          <span class="small">{formatRatesFreshness(state.rates)}</span>
        </div>
        <div class="hero-value">{formatMoney(dispValue, displayCurrency, { masked })}</div>
        <div class="hero-metrics">
          <div>
            <div class="hero-metric-k">Invested</div>
            <div class="hero-metric-v">{formatMoney(dispInvested, displayCurrency, { masked, compact: true })}</div>
          </div>
          <div>
            <div class="hero-metric-k">Gain / loss</div>
            <div class="hero-metric-v">
              {formatMoney(dispGain, displayCurrency, { masked, compact: true, signed: true })}
              {!masked && summary.totalBaseInvested > 0 ? ` (${summary.totalBaseGainPct.toFixed(1)}%)` : ''}
            </div>
          </div>
          <div>
            <div class="hero-metric-k">Est. interest/yr</div>
            <div class="hero-metric-v">{formatMoney(dispInterest, displayCurrency, { masked, compact: true })}</div>
          </div>
        </div>
      </div>

      {staleFx && (
        <div class="card" style={{ borderColor: 'var(--warn)', padding: '10px 14px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
            <span class="small warn">
              Exchange rates may be stale ({formatRatesFreshness(state.rates)}). Conversions use your last saved rates.
            </span>
            <button type="button" class="btn sm" onClick={() => props.onGoTab('settings')}>
              Rates
            </button>
          </div>
        </div>
      )}

      {needsBackupReminder && (
        <div class="card" style={{ borderColor: 'var(--accent)', padding: '12px 14px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: '14px' }}>Back up your data</div>
              <div class="small mute">It has been over 30 days since your last backup export.</div>
            </div>
            <div style={{ display: 'flex', gap: '6px' }}>
              <button type="button" class="btn sm" onClick={props.onDismissBackupReminder}>
                Later
              </button>
              <button type="button" class="btn pri sm" onClick={props.onOpenBackup}>
                Back up
              </button>
            </div>
          </div>
        </div>
      )}

      {state.holdings.length === 0 && state.plans.length === 0 && (
        <div class="card">
          <h2>Welcome to My Money</h2>
          <p class="mute">
            Track multi-currency investments, deposits, compound growth, and savings goals completely offline on your device.
          </p>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button type="button" class="btn pri" onClick={props.onOpenAddHolding}>
              Add first investment
            </button>
            <button type="button" class="btn" onClick={props.onOpenBackup}>
              Import v1 backup
            </button>
          </div>
        </div>
      )}

      {dueRecurring.length > 0 && (
        <div class="card">
          <div class="card-header">
            <h3>Monthly deposits due</h3>
            <span class="pill accent">{dueRecurring.length} ready</span>
          </div>
          {dueRecurring.map((h) => (
            <div
              key={h.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
                padding: '8px 0',
                borderBottom: '1px solid var(--line)',
              }}
            >
              <div>
                <div style={{ fontWeight: 600 }}>{h.name}</div>
                <div class="small mute">
                  Recurring: {formatMoney(h.recurringMonthly || 0, h.currency, { masked })} / mo
                </div>
              </div>
              <button type="button" class="btn soft sm" onClick={() => props.onLogRecurring(h)}>
                Log this month
              </button>
            </div>
          ))}
        </div>
      )}

      {upcomingMaturities.length > 0 && (
        <div class="card">
          <div class="card-header">
            <h3>Upcoming maturities</h3>
          </div>
          {upcomingMaturities.map(({ holding, diffDays }) => (
            <div
              key={holding.id}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '8px 0',
                borderBottom: '1px solid var(--line)',
                cursor: 'pointer',
              }}
              onClick={() => props.onOpenHolding(holding)}
            >
              <div>
                <div style={{ fontWeight: 600 }}>{holding.name}</div>
                <div class="small mute">{holding.maturityDate}</div>
              </div>
              <span class={`pill ${diffDays <= 7 ? 'warn' : 'accent'}`}>
                {diffDays > 0 ? `${diffDays}d left` : diffDays === 0 ? 'Today' : 'Matured'}
              </span>
            </div>
          ))}
        </div>
      )}

      {chartPoints.length >= 2 && (
        <div class="card">
          <div class="card-header">
            <h3>Net worth history</h3>
          </div>
          <div class="chart-box">
            <NetWorthHistoryChart
              points={chartPoints}
              currency={displayCurrency}
              masked={masked}
              themeKey={props.themeKey}
            />
          </div>
        </div>
      )}

      {topHoldings.length > 0 && (
        <div class="card">
          <div class="card-header">
            <h3>Top holdings</h3>
            <button type="button" class="btn sm" onClick={() => props.onGoTab('investments')}>
              See all ({summary.valuations.length})
            </button>
          </div>
          {topHoldings.map((v) => {
            const cat = state.categories.find((c) => c.id === v.holding.categoryId);
            const icon = resolveIconSpec(v.holding.icon, cat);
            const dispConv = convertCurrency(v.nativeValue, v.holding.currency, displayCurrency, state.rates);
            return (
              <div
                key={v.holding.id}
                class="holding-card"
                style={{ marginBottom: '8px' }}
                onClick={() => props.onOpenHolding(v.holding)}
              >
                <IconBadge icon={icon} size={42} label={v.holding.name} />
                <div class="holding-main">
                  <div class="holding-title">
                    {v.holding.pinned && <span aria-label="Pinned">★</span>}
                    <span>{v.holding.name}</span>
                  </div>
                  <div class="holding-sub">
                    {cat?.name}
                    {v.holding.provider ? ` · ${v.holding.provider}` : ''}
                  </div>
                </div>
                <div class="holding-vals">
                  <div class="holding-native">{formatMoney(v.nativeValue, v.holding.currency, { masked })}</div>
                  {v.holding.currency !== displayCurrency && (
                    <div class="holding-base">≈ {formatMoney(dispConv, displayCurrency, { masked })}</div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {state.plans.length > 0 && (
        <div class="card">
          <div class="card-header">
            <h3>Savings plans</h3>
            <button type="button" class="btn sm" onClick={() => props.onGoTab('plans')}>
              Manage
            </button>
          </div>
          {state.plans.slice(0, 3).map((plan) => {
            const evalPlan = evaluateSavingsPlan(plan, state.holdings, state.rates);
            return (
              <div key={plan.id} style={{ marginBottom: '10px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px', fontWeight: 600 }}>
                  <span>{plan.name}</span>
                  <span>{evalPlan.pct.toFixed(0)}%</span>
                </div>
                <div class="progress-track">
                  <div class="progress-fill" style={{ width: `${evalPlan.pct}%` }} />
                </div>
                <div class="small mute">
                  {formatMoney(evalPlan.totalSavedInPlanCurrency, plan.currency, { masked })} of{' '}
                  {formatMoney(plan.target, plan.currency, { masked })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
