import { useMemo, useState } from 'preact/hooks';
import { formatMoney } from '../data/currencies';
import { convertCurrency } from '../services/ratesProvider';
import type { AppState, CurrencyCode, TransactionKind } from '../types/finance';
import { MonthlyCashFlowChart } from '../components/Charts';
import { IconBadge, resolveIconSpec } from '../components/IconDisplay';

const PAGE_SIZE = 30;

export function HistoryTab(props: {
  state: AppState;
  displayCurrency: CurrencyCode;
  themeKey: string;
  onAddTx: () => void;
  onDeleteTx: (txId: string) => void;
}) {
  const { state, displayCurrency } = props;
  const baseCur = state.settings.baseCurrency;
  const masked = state.settings.privacyMode;
  const [filterHoldingId, setFilterHoldingId] = useState('');
  const [filterKind, setFilterKind] = useState<'' | TransactionKind>('');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const filtered = useMemo(() => {
    return state.transactions
      .filter((t) => (!filterHoldingId || t.holdingId === filterHoldingId) && (!filterKind || t.kind === filterKind))
      .slice()
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  }, [state.transactions, filterHoldingId, filterKind]);

  const totals = useMemo(() => {
    let dep = 0;
    let wd = 0;
    let interest = 0;
    for (const tx of filtered) {
      const h = state.holdings.find((x) => x.id === tx.holdingId);
      const cur = h?.currency ?? baseCur;
      const inDisp = convertCurrency(tx.amount, cur, displayCurrency, state.rates);
      if (tx.kind === 'dep') dep += inDisp;
      else if (tx.kind === 'wd') wd += inDisp;
      else if (tx.kind === 'int') interest += inDisp;
    }
    return { dep, wd, net: dep - wd, interest };
  }, [filtered, state.holdings, baseCur, displayCurrency, state.rates]);

  const monthlySeries = useMemo(() => {
    const map = new Map<string, { dep: number; wd: number }>();
    for (const tx of filtered) {
      if (tx.kind !== 'dep' && tx.kind !== 'wd') continue;
      const h = state.holdings.find((x) => x.id === tx.holdingId);
      const cur = h?.currency ?? baseCur;
      const inDisp = convertCurrency(tx.amount, cur, displayCurrency, state.rates);
      const ym = tx.date.slice(0, 7);
      const entry = map.get(ym) ?? { dep: 0, wd: 0 };
      if (tx.kind === 'dep') entry.dep += inDisp;
      else entry.wd += inDisp;
      map.set(ym, entry);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-18)
      .map(([month, v]) => ({ month, dep: v.dep, wd: v.wd }));
  }, [filtered, state.holdings, baseCur, displayCurrency, state.rates]);

  const shown = filtered.slice(0, visibleCount);

  return (
    <div>
      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-label">Deposited ({displayCurrency})</div>
          <div class="kpi-value good">{formatMoney(totals.dep, displayCurrency, { masked })}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Withdrawn ({displayCurrency})</div>
          <div class={`kpi-value ${totals.wd > 0 ? 'bad' : ''}`}>
            {formatMoney(totals.wd, displayCurrency, { masked })}
          </div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Net cash flow</div>
          <div class="kpi-value">{formatMoney(totals.net, displayCurrency, { masked, signed: true })}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Interest logged</div>
          <div class="kpi-value good">{formatMoney(totals.interest, displayCurrency, { masked })}</div>
        </div>
      </div>

      <div class="card">
        <div class="form-grid" style={{ marginBottom: '10px' }}>
          <select
            aria-label="Filter by investment"
            value={filterHoldingId}
            onChange={(e) => {
              setFilterHoldingId((e.currentTarget as HTMLSelectElement).value);
              setVisibleCount(PAGE_SIZE);
            }}
          >
            <option value="">All investments</option>
            {state.holdings.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name} ({h.currency})
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by entry type"
            value={filterKind}
            onChange={(e) => {
              setFilterKind((e.currentTarget as HTMLSelectElement).value as '' | TransactionKind);
              setVisibleCount(PAGE_SIZE);
            }}
          >
            <option value="">All activity types</option>
            <option value="dep">Deposits</option>
            <option value="wd">Withdrawals</option>
            <option value="int">Interest earned</option>
            <option value="val">Value updates</option>
          </select>
        </div>
        <button type="button" class="btn pri" onClick={props.onAddTx}>
          + Record deposit, withdrawal, interest, or value
        </button>
      </div>

      {monthlySeries.length > 0 && (
        <div class="card">
          <div class="card-header">
            <h2>Deposits and withdrawals by month ({displayCurrency})</h2>
          </div>
          <div class="chart-box">
            <MonthlyCashFlowChart
              months={monthlySeries}
              currency={displayCurrency}
              masked={masked}
              themeKey={props.themeKey}
            />
          </div>
        </div>
      )}

      <div class="card">
        <div class="card-header">
          <h2>Activity ({filtered.length})</h2>
        </div>
        {shown.length === 0 ? (
          <p class="mute" style={{ margin: 0 }}>
            No entries yet. Tap the button above to record a deposit, withdrawal, interest payment, or value update.
          </p>
        ) : (
          <>
            {shown.map((tx) => {
              const h = state.holdings.find((x) => x.id === tx.holdingId);
              const cat = h ? state.categories.find((c) => c.id === h.categoryId) : undefined;
              const icon = resolveIconSpec(h?.icon, cat);
              const cur = h?.currency ?? baseCur;
              const conv = convertCurrency(tx.amount, cur, displayCurrency, state.rates);
              const kindLabel =
                tx.kind === 'dep'
                  ? 'Deposit'
                  : tx.kind === 'wd'
                    ? 'Withdrawal'
                    : tx.kind === 'int'
                      ? 'Interest'
                      : 'Value set';
              const sign = tx.kind === 'wd' ? '−' : tx.kind === 'val' ? '' : '+';
              const cls = tx.kind === 'wd' ? 'bad' : tx.kind === 'val' ? '' : 'good';

              return (
                <div
                  key={tx.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '10px 0',
                    borderBottom: '1px solid var(--line)',
                  }}
                >
                  <IconBadge icon={icon} size={38} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: '14px' }}>
                      {h?.name ?? '(Deleted)'} · <span class="small mute">{kindLabel}</span>
                    </div>
                    <div class="small mute">
                      {tx.date}
                      {tx.note ? ` · ${tx.note}` : ''}
                      {tx.fxRate && cur !== baseCur ? ` · @ ${tx.fxRate.toFixed(2)}` : ''}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div class={cls} style={{ fontWeight: 700 }}>
                      {sign}
                      {formatMoney(tx.amount, cur, { masked })}
                    </div>
                    {cur !== displayCurrency && (
                      <div class="small mute">
                        ≈ {formatMoney(conv, displayCurrency, { masked })}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    class="icon-btn"
                    aria-label="Delete and undo entry"
                    onClick={() => props.onDeleteTx(tx.id)}
                  >
                    ✕
                  </button>
                </div>
              );
            })}
            {filtered.length > shown.length && (
              <button
                type="button"
                class="btn"
                style={{ width: '100%', marginTop: '10px' }}
                onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
              >
                Show more ({filtered.length - shown.length} remaining)
              </button>
            )}
            <p class="small mute" style={{ marginBottom: 0 }}>
              Deleting an entry cleanly undoes its effect on that investment&apos;s invested amount and value.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
