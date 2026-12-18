import { useMemo } from 'preact/hooks';
import { formatMoney } from '../data/currencies';
import { evaluateHolding } from '../services/financeMath';
import { convertCurrency } from '../services/ratesProvider';
import type {
  AppSettings,
  Category,
  CurrencyCode,
  Holding,
  RatesCache,
  Transaction,
} from '../types/finance';
import { BottomSheet } from './BottomSheet';
import { IconBadge, resolveIconSpec } from './IconDisplay';

export function HoldingDetailSheet(props: {
  open: boolean;
  holding: Holding | null;
  categories: Category[];
  transactions: Transaction[];
  rates: RatesCache;
  settings: AppSettings;
  displayCurrency: CurrencyCode;
  themeKey: string;
  onClose: () => void;
  onEdit: (holding: Holding) => void;
  onQuickTx: (holdingId: string, kind: 'dep' | 'wd' | 'int' | 'val') => void;
  onTogglePin: (holdingId: string) => void;
  onToggleArchive: (holdingId: string) => void;
  onDelete: (holdingId: string) => void;
  onDeleteTx: (txId: string) => void;
}) {
  const holding = props.holding;

  const val = useMemo(() => {
    if (!holding) return null;
    return evaluateHolding(holding, props.transactions, props.rates, props.settings.baseCurrency, 0, true);
  }, [holding, props.transactions, props.rates, props.settings.baseCurrency]);

  const history = useMemo(() => {
    if (!holding) return [];
    return props.transactions
      .filter((t) => t.holdingId === holding.id)
      .slice()
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  }, [holding, props.transactions]);

  if (!holding || !val) {
    return <BottomSheet open={false} title="" onClose={props.onClose}>{null}</BottomSheet>;
  }

  const cat = props.categories.find((c) => c.id === holding.categoryId);
  const icon = resolveIconSpec(holding.icon, cat);
  const masked = props.settings.privacyMode;
  const convertedVal = convertCurrency(holding.value, holding.currency, props.displayCurrency, props.rates);
  const showConverted = holding.currency !== props.displayCurrency;

  const daysToMaturity = holding.maturityDate
    ? Math.ceil((new Date(`${holding.maturityDate}T00:00:00`).getTime() - Date.now()) / 86400000)
    : null;

  return (
    <BottomSheet open={props.open} title={holding.name} onClose={props.onClose}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '14px' }}>
        <IconBadge icon={icon} size={52} label={holding.name} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
            <span class="pill">{cat?.name || 'Other'}</span>
            <span class="pill accent">{holding.currency}</span>
            {holding.provider && <span class="pill">{holding.provider}</span>}
            {holding.pinned && <span class="pill good">Pinned</span>}
            {holding.archived && <span class="pill warn">Archived</span>}
          </div>
          {daysToMaturity !== null && (
            <div class="small mute" style={{ marginTop: '4px' }}>
              {daysToMaturity > 0
                ? `Matures in ${daysToMaturity} days (${holding.maturityDate})`
                : daysToMaturity === 0
                  ? `Matures today (${holding.maturityDate})`
                  : `Matured on ${holding.maturityDate}`}
            </div>
          )}
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-label">Worth now</div>
          <div class="kpi-value">{formatMoney(val.nativeValue, holding.currency, { masked })}</div>
          {showConverted && (
            <div class="kpi-sub">
              ≈ {formatMoney(convertedVal, props.displayCurrency, { masked })}
            </div>
          )}
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Invested</div>
          <div class="kpi-value">{formatMoney(val.nativeInvested, holding.currency, { masked })}</div>
          {holding.rate !== null && (
            <div class="kpi-sub">
              {holding.rate}%/yr{holding.taxPct ? ` (${holding.taxPct}% tax)` : ''}
            </div>
          )}
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Gain (native)</div>
          <div class={`kpi-value ${val.nativeGain >= 0 ? 'good' : 'bad'}`}>
            {formatMoney(val.nativeGain, holding.currency, { masked, signed: true })}
          </div>
          <div class={`kpi-sub ${val.nativeGain >= 0 ? 'good' : 'bad'}`}>
            {val.nativeInvested > 0 ? `${val.nativeGainPct.toFixed(1)}%` : '—'}
          </div>
        </div>
        {props.settings.showGainInBaseWithFx && holding.currency !== props.settings.baseCurrency && (
          <div class="kpi-card">
            <div class="kpi-label">
              Gain in {props.settings.baseCurrency} {val.baseGainApprox ? '(approx.)' : '(incl. FX)'}
            </div>
            <div class={`kpi-value ${val.baseGain >= 0 ? 'good' : 'bad'}`}>
              {formatMoney(val.baseGain, props.settings.baseCurrency, { masked, signed: true })}
            </div>
            <div class={`kpi-sub ${val.baseGain >= 0 ? 'good' : 'bad'}`}>
              {val.baseInvested > 0 ? `${val.baseGainPct.toFixed(1)}%` : '—'}
            </div>
          </div>
        )}
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '14px' }}>
        <button type="button" class="btn pri sm" onClick={() => props.onQuickTx(holding.id, 'dep')}>
          + Deposit
        </button>
        <button type="button" class="btn sm" onClick={() => props.onQuickTx(holding.id, 'wd')}>
          − Withdraw
        </button>
        <button type="button" class="btn sm" onClick={() => props.onQuickTx(holding.id, 'int')}>
          + Interest
        </button>
        <button type="button" class="btn sm" onClick={() => props.onQuickTx(holding.id, 'val')}>
          Update value
        </button>
      </div>

      <div class="card" style={{ marginBottom: '14px' }}>
        <div class="card-header">
          <h3>History ({history.length})</h3>
        </div>
        {history.length === 0 ? (
          <p class="small mute" style={{ margin: 0 }}>No entries yet for {holding.name}.</p>
        ) : (
          <div>
            {history.slice(0, 20).map((tx) => {
              const label =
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
                    justifyContent: 'space-between',
                    gap: '8px',
                    padding: '8px 0',
                    borderBottom: '1px solid var(--line)',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: '14px' }}>
                      {label} · <span class="mute small">{tx.date}</span>
                    </div>
                    {tx.note && <div class="small mute">{tx.note}</div>}
                    {tx.fxRate && holding.currency !== props.settings.baseCurrency && (
                      <div class="small mute">
                        Rate: {tx.fxRate.toFixed(2)} {props.settings.baseCurrency}/{holding.currency}
                        {tx.feePct ? ` · Fee ${tx.feePct}%` : ''}
                      </div>
                    )}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <span class={cls} style={{ fontWeight: 700 }}>
                      {sign}
                      {formatMoney(tx.amount, holding.currency, { masked })}
                    </span>
                    <button
                      type="button"
                      class="icon-btn"
                      aria-label="Delete entry and undo"
                      onClick={() => props.onDeleteTx(tx.id)}
                    >
                      ✕
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
        <button type="button" class="btn sm" onClick={() => props.onEdit(holding)}>
          Edit details
        </button>
        <button type="button" class="btn sm" onClick={() => props.onTogglePin(holding.id)}>
          {holding.pinned ? 'Unpin' : 'Pin to top'}
        </button>
        <button type="button" class="btn sm" onClick={() => props.onToggleArchive(holding.id)}>
          {holding.archived ? 'Unarchive' : 'Archive'}
        </button>
        <button
          type="button"
          class="btn danger sm"
          onClick={() => {
            props.onDelete(holding.id);
            props.onClose();
          }}
        >
          Delete
        </button>
      </div>
    </BottomSheet>
  );
}
