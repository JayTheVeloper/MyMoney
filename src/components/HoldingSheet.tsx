import { useEffect, useState } from 'preact/hooks';
import { CURRENCIES, formatNumberInputWithCommas, parseNumericInput } from '../data/currencies';
import { DEFAULT_ICON } from '../data/icons';
import type { Category, CurrencyCode, Holding, IconSpec } from '../types/finance';
import { BottomSheet } from './BottomSheet';
import { IconBadge, resolveIconSpec } from './IconDisplay';
import { IconPickerSheet } from './IconPickerSheet';

export function HoldingSheet(props: {
  open: boolean;
  holding: Holding | null;
  categories: Category[];
  defaultCurrency: CurrencyCode;
  onSave: (data: {
    id?: string;
    name: string;
    categoryId: string;
    provider?: string;
    currency: CurrencyCode;
    invested: number;
    value: number;
    rate: number | null;
    taxPct?: number;
    recurringMonthly?: number;
    maturityDate?: string;
    icon?: IconSpec;
  }) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState(props.categories[0]?.id ?? 'cat_other');
  const [provider, setProvider] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>(props.defaultCurrency);
  const [investedStr, setInvestedStr] = useState('');
  const [valueStr, setValueStr] = useState('');
  const [rateStr, setRateStr] = useState('');
  const [taxStr, setTaxStr] = useState('');
  const [recurringStr, setRecurringStr] = useState('');
  const [maturityDate, setMaturityDate] = useState('');
  const [customIcon, setCustomIcon] = useState<IconSpec | undefined>(undefined);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [iconPickerOpen, setIconPickerOpen] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!props.open) return;
    setError('');
    if (props.holding) {
      const h = props.holding;
      setName(h.name);
      setCategoryId(h.categoryId);
      setProvider(h.provider ?? '');
      setCurrency(h.currency);
      setInvestedStr(formatNumberInputWithCommas(String(h.invested)));
      setValueStr(formatNumberInputWithCommas(String(h.value)));
      setRateStr(h.rate === null ? '' : String(h.rate));
      setTaxStr(h.taxPct ? String(h.taxPct) : '');
      setRecurringStr(h.recurringMonthly ? formatNumberInputWithCommas(String(h.recurringMonthly)) : '');
      setMaturityDate(h.maturityDate ?? '');
      setCustomIcon(h.icon);
      setShowAdvanced(Boolean(h.provider || h.taxPct || h.recurringMonthly || h.maturityDate));
    } else {
      setName('');
      setCategoryId(props.categories[0]?.id ?? 'cat_other');
      setProvider('');
      setCurrency(props.defaultCurrency);
      setInvestedStr('');
      setValueStr('');
      setRateStr('');
      setTaxStr('');
      setRecurringStr('');
      setMaturityDate('');
      setCustomIcon(undefined);
      setShowAdvanced(false);
    }
  }, [props.open, props.holding, props.categories, props.defaultCurrency]);

  const selectedCategory = props.categories.find((c) => c.id === categoryId);
  const effectiveIcon = resolveIconSpec(customIcon, selectedCategory);

  const handleSubmit = (e: Event) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) {
      setError('Enter an investment or account name.');
      return;
    }
    const invested = Math.max(0, parseNumericInput(investedStr));
    const value = valueStr.trim() === '' ? invested : Math.max(0, parseNumericInput(valueStr));
    const rate = rateStr.trim() === '' ? null : Math.max(0, parseNumericInput(rateStr));
    const taxPct = taxStr.trim() === '' ? undefined : Math.max(0, Math.min(100, parseNumericInput(taxStr)));
    const recurringMonthly = recurringStr.trim() === '' ? undefined : Math.max(0, parseNumericInput(recurringStr));

    props.onSave({
      id: props.holding?.id,
      name: cleanName,
      categoryId,
      provider: provider.trim() || undefined,
      currency,
      invested,
      value,
      rate,
      taxPct,
      recurringMonthly,
      maturityDate: maturityDate || undefined,
      icon: customIcon,
    });
    props.onClose();
  };

  return (
    <>
      <BottomSheet
        open={props.open}
        title={props.holding ? `Edit ${props.holding.name}` : 'Add investment'}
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
              <IconBadge icon={effectiveIcon} size={40} label="Customize icon" />
              <span>Change icon</span>
            </button>
            <div class="small mute">
              {customIcon ? 'Custom icon' : `Using ${selectedCategory?.name ?? 'category'} icon`}
            </div>
          </div>

          <div class="form-grid" style={{ marginBottom: '10px' }}>
            <label class="field">
              Name
              <input
                type="text"
                placeholder="e.g. GoTrade S&P 500"
                value={name}
                onInput={(e) => setName((e.currentTarget as HTMLInputElement).value)}
              />
            </label>
            <label class="field">
              Category
              <select
                value={categoryId}
                onChange={(e) => setCategoryId((e.currentTarget as HTMLSelectElement).value)}
              >
                {props.categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </label>
            <label class="field">
              Account currency
              <select
                value={currency}
                onChange={(e) => setCurrency((e.currentTarget as HTMLSelectElement).value as CurrencyCode)}
              >
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>{c.code} — {c.name}</option>
                ))}
              </select>
            </label>
          </div>

          <div class="form-grid" style={{ marginBottom: '10px' }}>
            <label class="field">
              Amount invested ({currency})
              <input
                type="text"
                inputmode="decimal"
                placeholder="0"
                value={investedStr}
                onInput={(e) => setInvestedStr(formatNumberInputWithCommas((e.currentTarget as HTMLInputElement).value))}
              />
            </label>
            <label class="field">
              Value now ({currency})
              <input
                type="text"
                inputmode="decimal"
                placeholder="Same as invested"
                value={valueStr}
                onInput={(e) => setValueStr(formatNumberInputWithCommas((e.currentTarget as HTMLInputElement).value))}
              />
            </label>
            <label class="field">
              Interest / growth (%/yr)
              <input
                type="number"
                inputmode="decimal"
                step="0.01"
                min="0"
                placeholder="Optional"
                value={rateStr}
                onInput={(e) => setRateStr((e.currentTarget as HTMLInputElement).value)}
              />
            </label>
          </div>

          <button
            type="button"
            class="btn sm"
            style={{ marginBottom: '10px' }}
            onClick={() => setShowAdvanced((s) => !s)}
          >
            {showAdvanced ? 'Hide optional details' : 'Optional: institution, tax, recurring, maturity'}
          </button>

          {showAdvanced && (
            <div class="form-grid" style={{ marginBottom: '12px' }}>
              <label class="field">
                Bank / broker / provider
                <input
                  type="text"
                  placeholder="e.g. GoTrade, Maya, BPI"
                  value={provider}
                  onInput={(e) => setProvider((e.currentTarget as HTMLInputElement).value)}
                />
              </label>
              <label class="field">
                Withholding tax on interest (%)
                <input
                  type="number"
                  inputmode="decimal"
                  step="0.1"
                  min="0"
                  max="100"
                  placeholder="e.g. 20"
                  value={taxStr}
                  onInput={(e) => setTaxStr((e.currentTarget as HTMLInputElement).value)}
                />
              </label>
              <label class="field">
                Monthly recurring ({currency})
                <input
                  type="text"
                  inputmode="decimal"
                  placeholder="Optional"
                  value={recurringStr}
                  onInput={(e) => setRecurringStr(formatNumberInputWithCommas((e.currentTarget as HTMLInputElement).value))}
                />
              </label>
              <label class="field">
                Maturity date
                <input
                  type="date"
                  value={maturityDate}
                  onChange={(e) => setMaturityDate((e.currentTarget as HTMLInputElement).value)}
                />
              </label>
            </div>
          )}

          {error && <p class="small bad">{error}</p>}

          <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
            <button type="button" class="btn" style={{ flex: 1 }} onClick={props.onClose}>
              Cancel
            </button>
            <button type="submit" class="btn pri" style={{ flex: 1 }}>
              {props.holding ? 'Save changes' : 'Add investment'}
            </button>
          </div>
        </form>
      </BottomSheet>

      <IconPickerSheet
        open={iconPickerOpen}
        initial={effectiveIcon}
        defaultIcon={selectedCategory?.icon ?? DEFAULT_ICON}
        onResetToDefault={() => setCustomIcon(undefined)}
        onSave={(ic) => setCustomIcon(ic)}
        onClose={() => setIconPickerOpen(false)}
      />
    </>
  );
}
