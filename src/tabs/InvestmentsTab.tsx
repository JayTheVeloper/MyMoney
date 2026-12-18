import { useMemo, useState } from 'preact/hooks';
import { formatMoney } from '../data/currencies';
import { evaluatePortfolio, type HoldingValuation } from '../services/financeMath';
import { convertCurrency } from '../services/ratesProvider';
import type { AppState, CurrencyCode, Holding } from '../types/finance';
import { AllocationDonutChart, InvestedVsValueChart } from '../components/Charts';
import { IconBadge, resolveIconSpec } from '../components/IconDisplay';

export function InvestmentsTab(props: {
  state: AppState;
  displayCurrency: CurrencyCode;
  themeKey: string;
  onAddHolding: () => void;
  onOpenHolding: (holding: Holding) => void;
  onQuickTx: (holdingId: string) => void;
  onMoveOrder: (holdingId: string, direction: -1 | 1) => void;
  onUpdateSettings: (patch: Partial<AppState['settings']>) => void;
  onManageCategories: () => void;
}) {
  const { state, displayCurrency } = props;
  const baseCur = state.settings.baseCurrency;
  const masked = state.settings.privacyMode;
  const [search, setSearch] = useState('');

  const summary = useMemo(
    () => evaluatePortfolio(state, state.settings.showArchivedHoldings),
    [state],
  );

  const activeSummary = useMemo(() => evaluatePortfolio(state, false), [state]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = summary.valuations.filter((v) => {
      if (!q) return true;
      const cat = state.categories.find((c) => c.id === v.holding.categoryId);
      return (
        v.holding.name.toLowerCase().includes(q) ||
        (v.holding.provider || '').toLowerCase().includes(q) ||
        v.holding.currency.toLowerCase().includes(q) ||
        (cat?.name || '').toLowerCase().includes(q)
      );
    });

    const sortBy = state.settings.sortInvestmentsBy;
    return list.slice().sort((a, b) => {
      const pinDiff = Number(Boolean(b.holding.pinned)) - Number(Boolean(a.holding.pinned));
      if (pinDiff !== 0) return pinDiff;
      if (sortBy === 'valueDesc') return b.baseValue - a.baseValue;
      if (sortBy === 'gainDesc') return b.nativeGainPct - a.nativeGainPct;
      if (sortBy === 'nameAsc') return a.holding.name.localeCompare(b.holding.name);
      return a.holding.order - b.holding.order;
    });
  }, [summary.valuations, search, state.categories, state.settings.sortInvestmentsBy]);

  const grouped = useMemo(() => {
    const mode = state.settings.groupInvestmentsBy;
    if (mode === 'none') return [{ title: '', items: filtered }];
    const buckets = new Map<string, HoldingValuation[]>();
    for (const v of filtered) {
      const key =
        mode === 'category'
          ? state.categories.find((c) => c.id === v.holding.categoryId)?.name ?? 'Other'
          : v.holding.provider?.trim() || 'No institution';
      const arr = buckets.get(key) ?? [];
      arr.push(v);
      buckets.set(key, arr);
    }
    return Array.from(buckets.entries()).map(([title, items]) => ({ title, items }));
  }, [filtered, state.settings.groupInvestmentsBy, state.categories]);

  const allocSlices = useMemo(() => {
    const map = new Map<string, { label: string; value: number; color: string }>();
    for (const v of activeSummary.valuations) {
      if (v.baseValue <= 0) continue;
      const cat = state.categories.find((c) => c.id === v.holding.categoryId);
      const key = cat?.id ?? 'other';
      const dispVal = convertCurrency(v.baseValue, baseCur, displayCurrency, state.rates);
      const existing = map.get(key);
      if (existing) {
        existing.value += dispVal;
      } else {
        map.set(key, {
          label: cat?.name ?? 'Other',
          value: dispVal,
          color: cat?.icon.color || '#1d5fa8',
        });
      }
    }
    return Array.from(map.values());
  }, [activeSummary.valuations, state.categories, baseCur, displayCurrency, state.rates]);

  const barItems = useMemo(
    () =>
      activeSummary.valuations.slice(0, 12).map((v) => ({
        name: v.holding.name.length > 14 ? `${v.holding.name.slice(0, 13)}…` : v.holding.name,
        invested: convertCurrency(v.baseInvested, baseCur, displayCurrency, state.rates),
        value: convertCurrency(v.baseValue, baseCur, displayCurrency, state.rates),
      })),
    [activeSummary.valuations, baseCur, displayCurrency, state.rates],
  );

  const dispInv = convertCurrency(activeSummary.totalBaseInvested, baseCur, displayCurrency, state.rates);
  const dispVal = convertCurrency(activeSummary.totalBaseValue, baseCur, displayCurrency, state.rates);
  const dispGain = convertCurrency(activeSummary.totalBaseGain, baseCur, displayCurrency, state.rates);
  const dispYr = convertCurrency(activeSummary.yearlyInterestBase, baseCur, displayCurrency, state.rates);

  const archivedCount = state.holdings.filter((h) => h.archived).length;

  return (
    <div>
      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-label">Invested ({displayCurrency})</div>
          <div class="kpi-value">{formatMoney(dispInv, displayCurrency, { masked })}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Worth now ({displayCurrency})</div>
          <div class="kpi-value">{formatMoney(dispVal, displayCurrency, { masked })}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">
            Gain / loss {activeSummary.hasApproxBaseGain ? '(approx. FX)' : ''}
          </div>
          <div class={`kpi-value ${dispGain >= 0 ? 'good' : 'bad'}`}>
            {formatMoney(dispGain, displayCurrency, { masked, signed: true })}
          </div>
          <div class={`kpi-sub ${dispGain >= 0 ? 'good' : 'bad'}`}>
            {!masked && activeSummary.totalBaseInvested > 0
              ? `${activeSummary.totalBaseGainPct.toFixed(1)}%`
              : '—'}
          </div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Est. interest / yr</div>
          <div class="kpi-value good">{formatMoney(dispYr, displayCurrency, { masked })}</div>
        </div>
      </div>

      <div class="card">
        <div class="form-grid" style={{ marginBottom: '10px' }}>
          <input
            type="search"
            placeholder="Search name, category, currency, or bank..."
            value={search}
            onInput={(e) => setSearch((e.currentTarget as HTMLInputElement).value)}
          />
          <select
            aria-label="Sort investments"
            value={state.settings.sortInvestmentsBy}
            onChange={(e) =>
              props.onUpdateSettings({
                sortInvestmentsBy: (e.currentTarget as HTMLSelectElement).value as AppState['settings']['sortInvestmentsBy'],
              })
            }
          >
            <option value="manual">Sort: Custom order</option>
            <option value="valueDesc">Sort: Highest value</option>
            <option value="gainDesc">Sort: Highest gain %</option>
            <option value="nameAsc">Sort: Name A–Z</option>
          </select>
          <select
            aria-label="Group investments"
            value={state.settings.groupInvestmentsBy}
            onChange={(e) =>
              props.onUpdateSettings({
                groupInvestmentsBy: (e.currentTarget as HTMLSelectElement).value as AppState['settings']['groupInvestmentsBy'],
              })
            }
          >
            <option value="none">Group: None</option>
            <option value="category">Group: Category</option>
            <option value="provider">Group: Institution</option>
          </select>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button type="button" class="btn pri sm" onClick={props.onAddHolding}>
              + Add investment
            </button>
            <button type="button" class="btn sm" onClick={props.onManageCategories}>
              Categories
            </button>
          </div>
          {archivedCount > 0 && (
            <button
              type="button"
              class={`chip ${state.settings.showArchivedHoldings ? 'on' : ''}`}
              onClick={() =>
                props.onUpdateSettings({ showArchivedHoldings: !state.settings.showArchivedHoldings })
              }
            >
              {state.settings.showArchivedHoldings ? 'Hide archived' : `Show archived (${archivedCount})`}
            </button>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div class="card">
          <p class="mute" style={{ margin: 0 }}>
            {state.holdings.length === 0
              ? 'No investments yet. Tap "+ Add investment" above to add your first account.'
              : 'No investments match your search.'}
          </p>
        </div>
      ) : (
        grouped.map((group) => (
          <div key={group.title || 'all'}>
            {group.title && (
              <div class="small mute" style={{ fontWeight: 700, margin: '10px 4px 6px', textTransform: 'uppercase' }}>
                {group.title} ({group.items.length})
              </div>
            )}
            {group.items.map((v) => {
              const h = v.holding;
              const cat = state.categories.find((c) => c.id === h.categoryId);
              const icon = resolveIconSpec(h.icon, cat);
              const dispValRow = convertCurrency(v.nativeValue, h.currency, displayCurrency, state.rates);
              const showConv = h.currency !== displayCurrency;

              const useBaseGain = state.settings.showGainInBaseWithFx && h.currency !== baseCur;
              const shownGain = useBaseGain ? v.baseGain : v.nativeGain;
              const shownGainPct = useBaseGain ? v.baseGainPct : v.nativeGainPct;
              const shownGainCur = useBaseGain ? baseCur : h.currency;

              return (
                <div
                  key={h.id}
                  class="holding-card"
                  style={{ opacity: h.archived ? 0.65 : 1 }}
                  onClick={() => props.onOpenHolding(h)}
                >
                  <IconBadge icon={icon} size={44} label={h.name} />
                  <div class="holding-main">
                    <div class="holding-title">
                      {h.pinned && <span aria-label="Pinned">★</span>}
                      <span>{h.name}</span>
                      {h.archived && <span class="pill warn">Archived</span>}
                    </div>
                    <div class="holding-sub">
                      {cat?.name || 'Other'} · {h.currency}
                      {h.provider ? ` · ${h.provider}` : ''}
                      {h.rate !== null ? ` · ${h.rate}%/yr` : ''}
                    </div>
                  </div>

                  <div class="holding-vals">
                    <div class="holding-native">{formatMoney(v.nativeValue, h.currency, { masked })}</div>
                    {showConv && (
                      <div class="holding-base">
                        ≈ {formatMoney(dispValRow, displayCurrency, { masked })}
                      </div>
                    )}
                    <div class={`holding-gain ${shownGain >= 0 ? 'good' : 'bad'}`}>
                      {formatMoney(shownGain, shownGainCur, { masked, signed: true })}
                      {!masked && (useBaseGain ? v.baseInvested : v.nativeInvested) > 0
                        ? ` (${shownGainPct.toFixed(1)}%)`
                        : ''}
                      {useBaseGain && v.baseGainApprox ? ' ~' : ''}
                    </div>
                  </div>

                  {state.settings.sortInvestmentsBy === 'manual' && !search.trim() && (
                    <div
                      style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        class="icon-btn"
                        aria-label={`Move ${h.name} up`}
                        onClick={() => props.onMoveOrder(h.id, -1)}
                      >
                        ▲
                      </button>
                      <button
                        type="button"
                        class="icon-btn"
                        aria-label={`Move ${h.name} down`}
                        onClick={() => props.onMoveOrder(h.id, 1)}
                      >
                        ▼
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    class="icon-btn"
                    aria-label={`Quick deposit or withdrawal for ${h.name}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      props.onQuickTx(h.id);
                    }}
                  >
                    ±
                  </button>
                </div>
              );
            })}
          </div>
        ))
      )}

      {activeSummary.valuations.length > 0 && (
        <div class="grid2" style={{ marginTop: '12px' }}>
          <div class="card">
            <div class="card-header">
              <h2>Allocation by category ({displayCurrency})</h2>
            </div>
            <div class="chart-box">
              <AllocationDonutChart
                slices={allocSlices}
                currency={displayCurrency}
                masked={masked}
                themeKey={props.themeKey}
              />
            </div>
          </div>
          <div class="card">
            <div class="card-header">
              <h2>Invested vs. worth now ({displayCurrency})</h2>
            </div>
            <div class="chart-box">
              <InvestedVsValueChart
                items={barItems}
                currency={displayCurrency}
                masked={masked}
                themeKey={props.themeKey}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
