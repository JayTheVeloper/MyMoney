import { useMemo, useState } from 'preact/hooks';
import { formatMoney, formatNumberInputWithCommas, parseNumericInput } from '../data/currencies';
import {
  runProjection,
  solveMonthlyNeeded,
  solveYearsToTarget,
} from '../services/financeMath';
import { createUid } from '../services/migration';
import { convertCurrency } from '../services/ratesProvider';
import type { AppState, CurrencyCode, ProjectionConfig, ProjectionScenario } from '../types/finance';
import { ProjectionChart } from '../components/Charts';

export function ProjectionTab(props: {
  state: AppState;
  displayCurrency: CurrencyCode;
  themeKey: string;
  onUpdateProjection: (patch: Partial<ProjectionConfig>) => void;
}) {
  const { state, displayCurrency } = props;
  const proj = state.projection;
  const baseCur = state.settings.baseCurrency;
  const masked = state.settings.privacyMode;

  const [scenarioName, setScenarioName] = useState('');
  const [compareScenarioId, setCompareScenarioId] = useState('');
  const [reverseTargetStr, setReverseTargetStr] = useState('1,000,000');

  const years = Math.max(1, Math.min(60, Math.round(proj.years) || 1));

  const mid = useMemo(
    () => runProjection(state.holdings, proj, state.rates, baseCur, 0),
    [state.holdings, proj, state.rates, baseCur],
  );
  const high = useMemo(
    () => runProjection(state.holdings, proj, state.rates, baseCur, 2),
    [state.holdings, proj, state.rates, baseCur],
  );
  const low = useMemo(
    () => runProjection(state.holdings, proj, state.rates, baseCur, -2),
    [state.holdings, proj, state.rates, baseCur],
  );

  const convertPts = (pts: number[]) =>
    pts.map((v) => convertCurrency(v, baseCur, displayCurrency, state.rates));

  const labels = useMemo(() => mid.points.map((_, i) => String(i)), [mid.points]);
  const startBase = mid.points[0] || 0;
  const contributedSeries = useMemo(
    () =>
      labels.map((_, i) =>
        convertCurrency(startBase + Math.max(0, proj.monthly) * 12 * i, baseCur, displayCurrency, state.rates),
      ),
    [labels, startBase, proj.monthly, baseCur, displayCurrency, state.rates],
  );

  const compareScenario = useMemo(() => {
    const found = proj.scenarios.find((s) => s.id === compareScenarioId);
    if (!found) return null;
    const sim = runProjection(
      state.holdings,
      {
        ...proj,
        mode: found.mode,
        start: found.start,
        monthly: found.monthly,
        rate: found.rate,
        years,
        fxDriftPct: found.fxDriftPct,
        inflationPct: found.inflationPct,
        useInflation: found.useInflation,
        useAfterTax: found.useAfterTax,
      },
      state.rates,
      baseCur,
      0,
    );
    return { name: found.name, points: convertPts(sim.points) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [compareScenarioId, proj.scenarios, state.holdings, state.rates, baseCur, displayCurrency, years]);

  const dispFinal = convertCurrency(mid.finalBalance, baseCur, displayCurrency, state.rates);
  const dispPut = convertCurrency(mid.totalContributed, baseCur, displayCurrency, state.rates);
  const dispInterest = convertCurrency(mid.interestEarned, baseCur, displayCurrency, state.rates);
  const dispNewSavings = convertCurrency(mid.newSavingsBalance, baseCur, displayCurrency, state.rates);

  const reverseTargetDisp = parseNumericInput(reverseTargetStr);
  const reverseTargetBase = convertCurrency(reverseTargetDisp, displayCurrency, baseCur, state.rates);
  const monthlyNeededBase = solveMonthlyNeeded(startBase, reverseTargetBase, proj.rate, years);
  const monthlyNeededDisp = convertCurrency(monthlyNeededBase, baseCur, displayCurrency, state.rates);
  const yearsSolve = solveYearsToTarget(startBase, proj.monthly, proj.rate, reverseTargetBase);

  const handleSaveScenario = (e: Event) => {
    e.preventDefault();
    const clean = scenarioName.trim() || `Scenario ${proj.scenarios.length + 1}`;
    const item: ProjectionScenario = {
      id: createUid(),
      name: clean,
      mode: proj.mode,
      start: proj.start,
      monthly: proj.monthly,
      rate: proj.rate,
      years: proj.years,
      fxDriftPct: proj.fxDriftPct,
      inflationPct: proj.inflationPct,
      useInflation: proj.useInflation,
      useAfterTax: proj.useAfterTax,
      savedAt: Date.now(),
    };
    props.onUpdateProjection({ scenarios: [item, ...proj.scenarios].slice(0, 8) });
    setScenarioName('');
    setCompareScenarioId(item.id);
  };

  return (
    <div>
      <div class="card">
        <div class="card-header">
          <h2>What if I keep saving?</h2>
        </div>

        <div class="form-grid" style={{ marginBottom: '10px' }}>
          <label class="field">
            Start from
            <select
              value={proj.mode}
              onChange={(e) =>
                props.onUpdateProjection({ mode: (e.currentTarget as HTMLSelectElement).value as 'inv' | 'custom' })
              }
            >
              <option value="inv">My investments (each at its own rate)</option>
              <option value="custom">A custom amount</option>
            </select>
          </label>

          {proj.mode === 'custom' && (
            <label class="field">
              Starting amount ({baseCur})
              <input
                type="text"
                inputmode="decimal"
                value={formatNumberInputWithCommas(String(proj.start))}
                onInput={(e) =>
                  props.onUpdateProjection({
                    start: Math.max(0, parseNumericInput((e.currentTarget as HTMLInputElement).value)),
                  })
                }
              />
            </label>
          )}

          <label class="field">
            Add each month ({baseCur})
            <input
              type="text"
              inputmode="decimal"
              value={formatNumberInputWithCommas(String(proj.monthly))}
              onInput={(e) =>
                props.onUpdateProjection({
                  monthly: Math.max(0, parseNumericInput((e.currentTarget as HTMLInputElement).value)),
                })
              }
            />
          </label>

          <label class="field">
            {proj.mode === 'inv' ? 'Rate for new savings (%)' : 'Interest per year (%)'}
            <input
              type="number"
              inputmode="decimal"
              step="0.1"
              min="0"
              value={proj.rate}
              onInput={(e) =>
                props.onUpdateProjection({
                  rate: Math.max(0, parseFloat((e.currentTarget as HTMLInputElement).value) || 0),
                })
              }
            />
          </label>

          <label class="field">
            Years
            <input
              type="number"
              inputmode="numeric"
              min="1"
              max="60"
              value={proj.years}
              onInput={(e) =>
                props.onUpdateProjection({
                  years: Math.max(1, Math.min(60, parseInt((e.currentTarget as HTMLInputElement).value, 10) || 1)),
                })
              }
            />
          </label>

          <label class="field">
            Foreign currency move (%/yr)
            <input
              type="number"
              inputmode="decimal"
              step="0.5"
              value={proj.fxDriftPct}
              onInput={(e) =>
                props.onUpdateProjection({
                  fxDriftPct: parseFloat((e.currentTarget as HTMLInputElement).value) || 0,
                })
              }
            />
          </label>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
          <button
            type="button"
            class={`chip ${proj.useAfterTax ? 'on' : ''}`}
            onClick={() => props.onUpdateProjection({ useAfterTax: !proj.useAfterTax })}
          >
            After withholding tax {proj.useAfterTax ? '✓' : ''}
          </button>
          <button
            type="button"
            class={`chip ${proj.useInflation ? 'on' : ''}`}
            onClick={() => props.onUpdateProjection({ useInflation: !proj.useInflation })}
          >
            Inflation-adjusted {proj.useInflation ? '✓' : ''}
          </button>
          {proj.useInflation && (
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '13px' }}>
              <span class="mute">Inflation %/yr:</span>
              <input
                type="number"
                step="0.1"
                min="0"
                max="30"
                style={{ width: '82px' }}
                value={proj.inflationPct}
                onInput={(e) =>
                  props.onUpdateProjection({
                    inflationPct: Math.max(0, parseFloat((e.currentTarget as HTMLInputElement).value) || 0),
                  })
                }
              />
            </label>
          )}
        </div>

        {proj.mode === 'inv' && (
          <p class="small mute" style={{ marginBottom: 0 }}>
            {state.holdings.some((h) => !h.archived)
              ? 'Each investment compounds monthly in its own currency at its own rate, then converts to your base currency.'
              : 'Add investments first, or switch "Start from" to a custom amount.'}
          </p>
        )}
      </div>

      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-label">
            After {years} {years === 1 ? 'year' : 'years'} ({displayCurrency})
          </div>
          <div class="kpi-value">{formatMoney(dispFinal, displayCurrency, { masked })}</div>
          {proj.useInflation && <div class="kpi-sub">In today&apos;s purchasing power</div>}
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Start + new savings</div>
          <div class="kpi-value">{formatMoney(dispPut, displayCurrency, { masked })}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Interest / growth</div>
          <div class={`kpi-value ${dispInterest >= 0 ? 'good' : 'bad'}`}>
            {formatMoney(dispInterest, displayCurrency, { masked, signed: true })}
          </div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">+2 / −2 pts range</div>
          <div class="kpi-value" style={{ fontSize: '15px' }}>
            {formatMoney(convertCurrency(high.finalBalance, baseCur, displayCurrency, state.rates), displayCurrency, {
              masked,
              compact: true,
            })}
          </div>
          <div class="kpi-sub">
            Low:{' '}
            {formatMoney(convertCurrency(low.finalBalance, baseCur, displayCurrency, state.rates), displayCurrency, {
              masked,
              compact: true,
            })}
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h2>Growth over time ({displayCurrency})</h2>
        </div>
        <div class="chart-box tall">
          <ProjectionChart
            labels={labels}
            high={convertPts(high.points)}
            mid={convertPts(mid.points)}
            low={convertPts(low.points)}
            contributed={contributedSeries}
            midLabel={proj.mode === 'inv' ? 'Your rates' : `Your rate (${proj.rate}%)`}
            compareScenario={compareScenario}
            currency={displayCurrency}
            masked={masked}
            themeKey={props.themeKey}
          />
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h3>Per-holding breakdown (Year {years})</h3>
        </div>
        <div class="table-wrap">
          <table class="compact">
            <thead>
              <tr>
                <th>Where the money is</th>
                <th>Rate</th>
                <th>Now</th>
                <th>After {years} yr ({displayCurrency})</th>
              </tr>
            </thead>
            <tbody>
              {mid.items.map((item) => (
                <tr key={item.id}>
                  <td>
                    {item.name} <span class="mute small">({item.currency})</span>
                  </td>
                  <td>{item.rate.toFixed(1)}%</td>
                  <td>
                    {formatMoney(
                      convertCurrency(item.startBase, baseCur, displayCurrency, state.rates),
                      displayCurrency,
                      { masked },
                    )}
                  </td>
                  <td>
                    {formatMoney(
                      convertCurrency(item.endBase, baseCur, displayCurrency, state.rates),
                      displayCurrency,
                      { masked },
                    )}
                  </td>
                </tr>
              ))}
              {proj.monthly > 0 && (
                <tr>
                  <td>New monthly savings</td>
                  <td>{proj.rate}%</td>
                  <td>{formatMoney(0, displayCurrency, { masked })}</td>
                  <td>{formatMoney(dispNewSavings, displayCurrency, { masked })}</td>
                </tr>
              )}
              <tr>
                <td><b>Total</b></td>
                <td />
                <td>
                  <b>
                    {formatMoney(
                      convertCurrency(startBase, baseCur, displayCurrency, state.rates),
                      displayCurrency,
                      { masked },
                    )}
                  </b>
                </td>
                <td><b>{formatMoney(dispFinal, displayCurrency, { masked })}</b></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div class="grid2">
        <div class="card">
          <h3>Reverse target calculator</h3>
          <p class="small mute" style={{ marginTop: '4px' }}>
            Find what it takes to reach a target amount from your current starting balance.
          </p>
          <label class="field" style={{ marginBottom: '10px' }}>
            Target wealth ({displayCurrency})
            <input
              type="text"
              inputmode="decimal"
              value={reverseTargetStr}
              onInput={(e) => setReverseTargetStr(formatNumberInputWithCommas((e.currentTarget as HTMLInputElement).value))}
            />
          </label>
          <div class="small" style={{ marginBottom: '4px' }}>
            To reach it in <b>{years} yr</b> at {proj.rate}%/yr: save{' '}
            <b>{formatMoney(monthlyNeededDisp, displayCurrency, { masked })} / month</b>.
          </div>
          <div class="small mute">
            At {formatMoney(convertCurrency(proj.monthly, baseCur, displayCurrency, state.rates), displayCurrency, { masked })}/mo:{' '}
            {yearsSolve.reachable ? `reaches target in ~${yearsSolve.years} years` : 'increase monthly savings or rate'}.
          </div>
        </div>

        <div class="card">
          <h3>Save &amp; compare scenarios</h3>
          <form onSubmit={handleSaveScenario} style={{ display: 'flex', gap: '8px', margin: '8px 0' }}>
            <input
              type="text"
              placeholder="e.g. Aggressive +10k/mo"
              value={scenarioName}
              onInput={(e) => setScenarioName((e.currentTarget as HTMLInputElement).value)}
            />
            <button type="submit" class="btn pri">Save</button>
          </form>
          {proj.scenarios.length === 0 ? (
            <p class="small mute" style={{ marginBottom: 0 }}>
              Save a scenario to overlay and compare it against your current plan.
            </p>
          ) : (
            <div>
              {proj.scenarios.map((s) => (
                <div
                  key={s.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '6px',
                    padding: '6px 0',
                    borderBottom: '1px solid var(--line)',
                  }}
                >
                  <button
                    type="button"
                    class={`chip ${compareScenarioId === s.id ? 'on' : ''}`}
                    onClick={() => setCompareScenarioId((cur) => (cur === s.id ? '' : s.id))}
                  >
                    {s.name} ({s.rate}% · {formatMoney(s.monthly, baseCur, { masked, compact: true })}/mo)
                  </button>
                  <button
                    type="button"
                    class="icon-btn"
                    aria-label={`Delete scenario ${s.name}`}
                    onClick={() => {
                      if (compareScenarioId === s.id) setCompareScenarioId('');
                      props.onUpdateProjection({
                        scenarios: proj.scenarios.filter((x) => x.id !== s.id),
                      });
                    }}
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
