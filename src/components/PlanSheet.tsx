import { useEffect, useState } from 'preact/hooks';
import { CURRENCIES, formatMoney, formatNumberInputWithCommas, parseNumericInput } from '../data/currencies';
import { DEFAULT_ICON } from '../data/icons';
import { convertCurrency } from '../services/ratesProvider';
import type { CurrencyCode, Holding, IconSpec, RatesCache, SavingsPlan } from '../types/finance';
import { BottomSheet } from './BottomSheet';
import { IconBadge } from './IconDisplay';
import { IconPickerSheet } from './IconPickerSheet';

export function PlanSheet(props: {
  open: boolean;
  plan: SavingsPlan | null;
  holdings: Holding[];
  rates: RatesCache;
  defaultCurrency: CurrencyCode;
  onSave: (data: {
    id?: string;
    name: string;
    currency: CurrencyCode;
    target: number;
    date: string;
    saved: number;
    monthly: number;
    rate: number;
    linkedHoldingIds: string[];
    icon?: IconSpec;
  }) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>(props.defaultCurrency);
  const [targetStr, setTargetStr] = useState('');
  const [date, setDate] = useState('');
  const [savedStr, setSavedStr] = useState('');
  const [monthlyStr, setMonthlyStr] = useState('');
  const [rateStr, setRateStr] = useState('3');
  const [linkedIds, setLinkedIds] = useState<string[]>([]);
  const [icon, setIcon] = useState<IconSpec>({ kind: 'svg', value: 'target', color: '#1d5fa8' });
  const [iconPickerOpen, setIconPickerOpen] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!props.open) return;
    setError('');
    if (props.plan) {
      const p = props.plan;
      setName(p.name);
      setCurrency(p.currency);
      setTargetStr(formatNumberInputWithCommas(String(p.target)));
      setDate(p.date || '');
      setSavedStr(formatNumberInputWithCommas(String(p.saved)));
      setMonthlyStr(formatNumberInputWithCommas(String(p.monthly)));
      setRateStr(String(p.rate));
      setLinkedIds(p.linkedHoldingIds || []);
      setIcon(p.icon ?? { kind: 'svg', value: 'target', color: '#1d5fa8' });
    } else {
      setName('');
      setCurrency(props.defaultCurrency);
      setTargetStr('');
      setDate('');
      setSavedStr('0');
      setMonthlyStr('5,000');
      setRateStr('3');
      setLinkedIds([]);
      setIcon({ kind: 'svg', value: 'target', color: '#1d5fa8' });
    }
  }, [props.open, props.plan, props.defaultCurrency]);

  const activeHoldings = props.holdings.filter((h) => !h.archived);

  const toggleLink = (id: string) => {
    setLinkedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleSubmit = (e: Event) => {
    e.preventDefault();
    const clean = name.trim();
    const target = parseNumericInput(targetStr);
    if (!clean) {
      setError('Enter a goal name.');
      return;
    }
    if (target <= 0) {
      setError('Enter a target amount greater than zero.');
      return;
    }
    props.onSave({
      id: props.plan?.id,
      name: clean,
      currency,
      target,
      date,
      saved: Math.max(0, parseNumericInput(savedStr)),
      monthly: Math.max(0, parseNumericInput(monthlyStr)),
      rate: Math.max(0, parseNumericInput(rateStr)),
      linkedHoldingIds: linkedIds,
      icon,
    });
    props.onClose();
  };

  return (
    <>
      <BottomSheet
        open={props.open}
        title={props.plan ? `Edit ${props.plan.name}` : 'New savings plan'}
        onClose={props.onClose}
      >
        <form onSubmit={handleSubmit}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
            <button
              type="button"
              class="btn"
              style={{ padding: '6px 10px', gap: '10px' }}
              onClick={() => setIconPickerOpen(true)}
            >
              <IconBadge icon={icon} size={40} label="Goal icon" />
              <span>Goal icon</span>
            </button>
          </div>

          <div class="form-grid" style={{ marginBottom: '10px' }}>
            <label class="field">
              Goal
              <input
                type="text"
                placeholder="e.g. Emergency fund, Tokyo trip"
                value={name}
                onInput={(e) => setName((e.currentTarget as HTMLInputElement).value)}
              />
            </label>
            <label class="field">
              Goal currency
              <select
                value={currency}
                onChange={(e) => setCurrency((e.currentTarget as HTMLSelectElement).value as CurrencyCode)}
              >
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>{c.code} — {c.name}</option>
                ))}
              </select>
            </label>
            <label class="field">
              Target amount ({currency})
              <input
                type="text"
                inputmode="decimal"
                placeholder="100,000"
                value={targetStr}
                onInput={(e) => setTargetStr(formatNumberInputWithCommas((e.currentTarget as HTMLInputElement).value))}
              />
            </label>
            <label class="field">
              Target date (optional)
              <input
                type="date"
                value={date}
                onChange={(e) => setDate((e.currentTarget as HTMLInputElement).value)}
              />
            </label>
            <label class="field">
              Manual saved so far ({currency})
              <input
                type="text"
                inputmode="decimal"
                value={savedStr}
                onInput={(e) => setSavedStr(formatNumberInputWithCommas((e.currentTarget as HTMLInputElement).value))}
              />
            </label>
            <label class="field">
              Added per month ({currency})
              <input
                type="text"
                inputmode="decimal"
                value={monthlyStr}
                onInput={(e) => setMonthlyStr(formatNumberInputWithCommas((e.currentTarget as HTMLInputElement).value))}
              />
            </label>
            <label class="field">
              Interest (%/yr)
              <input
                type="number"
                inputmode="decimal"
                step="0.1"
                min="0"
                value={rateStr}
                onInput={(e) => setRateStr((e.currentTarget as HTMLInputElement).value)}
              />
            </label>
          </div>

          {activeHoldings.length > 0 && (
            <div class="card" style={{ background: 'var(--bg)', marginBottom: '12px' }}>
              <div style={{ fontWeight: 700, fontSize: '13px', marginBottom: '6px' }}>
                Link existing investments (auto-converted to {currency})
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {activeHoldings.map((h) => {
                  const selected = linkedIds.includes(h.id);
                  const conv = convertCurrency(h.value, h.currency, currency, props.rates);
                  return (
                    <button
                      key={h.id}
                      type="button"
                      class={`chip ${selected ? 'on' : ''}`}
                      onClick={() => toggleLink(h.id)}
                    >
                      {h.name} ({formatMoney(conv, currency)})
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {error && <p class="small bad">{error}</p>}

          <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
            <button type="button" class="btn" style={{ flex: 1 }} onClick={props.onClose}>
              Cancel
            </button>
            <button type="submit" class="btn pri" style={{ flex: 1 }}>
              {props.plan ? 'Save plan' : 'Add plan'}
            </button>
          </div>
        </form>
      </BottomSheet>

      <IconPickerSheet
        open={iconPickerOpen}
        initial={icon}
        defaultIcon={{ ...DEFAULT_ICON, value: 'target' }}
        onSave={(ic) => setIcon(ic)}
        onClose={() => setIconPickerOpen(false)}
      />
    </>
  );
}
