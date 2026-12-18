import { useEffect, useState } from 'preact/hooks';
import { formatMoney, formatNumberInputWithCommas, parseNumericInput } from '../data/currencies';
import { todayIso } from '../services/migration';
import { getEffectiveRate } from '../services/ratesProvider';
import type { CurrencyCode, Holding, RatesCache, TransactionKind } from '../types/finance';
import { BottomSheet } from './BottomSheet';

export function TransactionSheet(props: {
  open: boolean;
  holdings: Holding[];
  initialHoldingId?: string;
  initialKind?: TransactionKind;
  baseCurrency: CurrencyCode;
  rates: RatesCache;
  onSubmit: (payload: {
    holdingId: string;
    kind: TransactionKind;
    amount: number;
    date: string;
    note: string;
    fxRate?: number;
    baseAmount?: number;
    feePct?: number;
  }) => void;
  onClose: () => void;
}) {
  const activeHoldings = props.holdings.filter((h) => !h.archived);
  const [holdingId, setHoldingId] = useState(props.initialHoldingId || activeHoldings[0]?.id || '');
  const [kind, setKind] = useState<TransactionKind>(props.initialKind || 'dep');
  const [amountStr, setAmountStr] = useState('');
  const [baseAmountStr, setBaseAmountStr] = useState('');
  const [fxRateStr, setFxRateStr] = useState('');
  const [feePctStr, setFeePctStr] = useState('');
  const [date, setDate] = useState(todayIso());
  const [note, setNote] = useState('');
  const [showFxHelper, setShowFxHelper] = useState(true);
  const [error, setError] = useState('');

  const holding = activeHoldings.find((h) => h.id === holdingId) ?? activeHoldings[0];
  const isForeign = Boolean(holding && holding.currency !== props.baseCurrency);

  useEffect(() => {
    if (!props.open) return;
    setError('');
    const targetId =
      props.initialHoldingId && activeHoldings.some((h) => h.id === props.initialHoldingId)
        ? props.initialHoldingId
        : activeHoldings[0]?.id || '';
    setHoldingId(targetId);
    setKind(props.initialKind || 'dep');
    setAmountStr('');
    setBaseAmountStr('');
    setFeePctStr('');
    setDate(todayIso());
    setNote('');
    const h = activeHoldings.find((x) => x.id === targetId);
    if (h && h.currency !== props.baseCurrency) {
      setFxRateStr(String(getEffectiveRate(props.rates, h.currency)));
      setShowFxHelper(true);
    } else {
      setFxRateStr('1');
      setShowFxHelper(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.open, props.initialHoldingId, props.initialKind]);

  useEffect(() => {
    if (!holding) return;
    if (holding.currency !== props.baseCurrency) {
      setFxRateStr(String(getEffectiveRate(props.rates, holding.currency)));
      setShowFxHelper(true);
    } else {
      setFxRateStr('1');
      setShowFxHelper(false);
    }
  }, [holdingId, holding?.currency, props.baseCurrency, props.rates]);

  const recalcFromBase = (nextBaseStr: string, nextRateStr: string, nextFeeStr: string) => {
    const baseAmt = parseNumericInput(nextBaseStr);
    const rate = parseNumericInput(nextRateStr);
    const fee = Math.max(0, Math.min(99, parseNumericInput(nextFeeStr)));
    if (baseAmt > 0 && rate > 0) {
      const netBase = baseAmt * (1 - fee / 100);
      const converted = netBase / rate;
      setAmountStr(formatNumberInputWithCommas(converted.toFixed(2)));
    } else if (!nextBaseStr.trim()) {
      setAmountStr('');
    }
  };

  const handleSubmit = (e: Event) => {
    e.preventDefault();
    if (!holding) {
      setError('Add an investment first.');
      return;
    }
    const amt = parseNumericInput(amountStr);
    if (kind === 'val') {
      if (amountStr.trim() === '' || amt < 0) {
        setError('Enter the current value (0 or greater).');
        return;
      }
    } else if (amt <= 0) {
      setError('Enter an amount greater than zero.');
      return;
    }
    if (kind === 'wd' && amt > holding.value) {
      setError(
        `Cannot withdraw more than ${holding.name} is worth now (${formatMoney(holding.value, holding.currency)}).`,
      );
      return;
    }

    const usedFx = isForeign ? Math.max(0, parseNumericInput(fxRateStr)) || getEffectiveRate(props.rates, holding.currency) : 1;
    const typedBase = parseNumericInput(baseAmountStr);
    const computedBase = typedBase > 0 ? typedBase : amt * usedFx;
    const feePct = parseNumericInput(feePctStr);

    props.onSubmit({
      holdingId: holding.id,
      kind,
      amount: amt,
      date: date || todayIso(),
      note: note.trim(),
      fxRate: usedFx,
      baseAmount: kind === 'val' ? undefined : computedBase,
      feePct: feePct > 0 ? feePct : undefined,
    });
    props.onClose();
  };

  return (
    <BottomSheet open={props.open} title="Record activity" onClose={props.onClose}>
      {activeHoldings.length === 0 ? (
        <p class="mute">Add an investment first before recording deposits, withdrawals, interest, or value updates.</p>
      ) : (
        <form onSubmit={handleSubmit}>
          <div class="chip-row" style={{ marginBottom: '12px' }}>
            {[
              { id: 'dep', label: 'Deposit' },
              { id: 'wd', label: 'Withdrawal' },
              { id: 'int', label: 'Interest earned' },
              { id: 'val', label: 'Update value' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                class={`chip ${kind === item.id ? 'on' : ''}`}
                onClick={() => setKind(item.id as TransactionKind)}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div class="form-grid" style={{ marginBottom: '10px' }}>
            <label class="field">
              Investment
              <select
                value={holding?.id || ''}
                onChange={(e) => setHoldingId((e.currentTarget as HTMLSelectElement).value)}
              >
                {activeHoldings.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name} ({h.currency})
                  </option>
                ))}
              </select>
            </label>
            <label class="field">
              Date
              <input
                type="date"
                value={date}
                onChange={(e) => setDate((e.currentTarget as HTMLInputElement).value)}
              />
            </label>
          </div>

          {holding && isForeign && (kind === 'dep' || kind === 'wd') && (
            <div class="card" style={{ background: 'var(--bg)', marginBottom: '10px' }}>
              <div class="card-header" style={{ marginBottom: showFxHelper ? '8px' : 0 }}>
                <span class="small" style={{ fontWeight: 700 }}>
                  Convert from {props.baseCurrency} to {holding.currency}
                </span>
                <button
                  type="button"
                  class="btn sm"
                  onClick={() => setShowFxHelper((s) => !s)}
                >
                  {showFxHelper ? 'Hide' : 'Show'}
                </button>
              </div>
              {showFxHelper && (
                <div class="form-grid">
                  <label class="field">
                    Amount in {props.baseCurrency}
                    <input
                      type="text"
                      inputmode="decimal"
                      placeholder="Type home currency"
                      value={baseAmountStr}
                      onInput={(e) => {
                        const v = formatNumberInputWithCommas((e.currentTarget as HTMLInputElement).value);
                        setBaseAmountStr(v);
                        recalcFromBase(v, fxRateStr, feePctStr);
                      }}
                    />
                  </label>
                  <label class="field">
                    Rate (1 {holding.currency} = {props.baseCurrency})
                    <input
                      type="number"
                      inputmode="decimal"
                      step="0.0001"
                      min="0"
                      value={fxRateStr}
                      onInput={(e) => {
                        const r = (e.currentTarget as HTMLInputElement).value;
                        setFxRateStr(r);
                        recalcFromBase(baseAmountStr, r, feePctStr);
                      }}
                    />
                  </label>
                  <label class="field">
                    Fee % (optional)
                    <input
                      type="number"
                      inputmode="decimal"
                      step="0.1"
                      min="0"
                      max="50"
                      placeholder="0"
                      value={feePctStr}
                      onInput={(e) => {
                        const f = (e.currentTarget as HTMLInputElement).value;
                        setFeePctStr(f);
                        recalcFromBase(baseAmountStr, fxRateStr, f);
                      }}
                    />
                  </label>
                </div>
              )}
            </div>
          )}

          <div class="form-grid" style={{ marginBottom: '10px' }}>
            <label class="field">
              {kind === 'val'
                ? `New value (${holding?.currency})`
                : `Amount (${holding?.currency})`}
              <input
                type="text"
                inputmode="decimal"
                placeholder={kind === 'val' && holding ? String(holding.value) : '0'}
                value={amountStr}
                onInput={(e) => setAmountStr(formatNumberInputWithCommas((e.currentTarget as HTMLInputElement).value))}
              />
            </label>
            <label class="field">
              Note (optional)
              <input
                type="text"
                placeholder={kind === 'int' ? 'e.g. Monthly interest' : 'e.g. Payday transfer'}
                value={note}
                onInput={(e) => setNote((e.currentTarget as HTMLInputElement).value)}
              />
            </label>
          </div>

          {holding && (
            <p class="small mute" style={{ marginTop: 0 }}>
              {kind === 'dep' && `Adds to both invested and current value of ${holding.name}.`}
              {kind === 'wd' && `Subtracts from both invested and value (worth now: ${formatMoney(holding.value, holding.currency)}).`}
              {kind === 'int' && `Adds earned interest to current value without changing your invested cost.`}
              {kind === 'val' && `Sets ${holding.name}'s current value while keeping your invested cost untouched.`}
            </p>
          )}

          {error && <p class="small bad">{error}</p>}

          <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
            <button type="button" class="btn" style={{ flex: 1 }} onClick={props.onClose}>
              Cancel
            </button>
            <button type="submit" class="btn pri" style={{ flex: 1 }}>
              Save entry
            </button>
          </div>
        </form>
      )}
    </BottomSheet>
  );
}
