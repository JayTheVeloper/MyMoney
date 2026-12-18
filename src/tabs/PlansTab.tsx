import { formatMoney, formatNumberInputWithCommas, parseNumericInput } from '../data/currencies';
import { DEFAULT_ICON } from '../data/icons';
import { evaluateSavingsPlan } from '../services/financeMath';
import { convertCurrency } from '../services/ratesProvider';
import type { AppState, CurrencyCode, SavingsPlan } from '../types/finance';
import { IconBadge } from '../components/IconDisplay';

export function PlansTab(props: {
  state: AppState;
  displayCurrency: CurrencyCode;
  onAddPlan: () => void;
  onEditPlan: (plan: SavingsPlan) => void;
  onQuickUpdatePlan: (planId: string, patch: Partial<SavingsPlan>) => void;
  onDeletePlan: (planId: string) => void;
}) {
  const { state, displayCurrency } = props;
  const masked = state.settings.privacyMode;

  return (
    <div>
      <div class="card">
        <div class="card-header" style={{ marginBottom: state.plans.length ? 0 : '8px' }}>
          <h2>Savings plans ({state.plans.length})</h2>
          <button type="button" class="btn pri sm" onClick={props.onAddPlan}>
            + Add plan
          </button>
        </div>
        {state.plans.length === 0 && (
          <p class="mute" style={{ margin: 0 }}>
            Set a goal, choose its currency, link existing investments if you want, and see what to save each month.
          </p>
        )}
      </div>

      {state.plans.map((plan) => {
        const info = evaluateSavingsPlan(plan, state.holdings, state.rates);
        const targetInDisplay = convertCurrency(plan.target, plan.currency, displayCurrency, state.rates);
        const savedInDisplay = convertCurrency(
          info.totalSavedInPlanCurrency,
          plan.currency,
          displayCurrency,
          state.rates,
        );

        const trackMsg = info.goalReached
          ? 'Goal reached.'
          : info.reachable
            ? !plan.date || info.projectedMonths <= info.monthsUntilTarget
              ? `At ${formatMoney(plan.monthly, plan.currency, { masked })} a month you’ll get there by ${info.projectedDateLabel}.`
              : `At ${formatMoney(plan.monthly, plan.currency, { masked })} a month you’ll reach it by ${info.projectedDateLabel} (after your target date).`
            : 'Increase your monthly contribution or rate to reach this goal.';

        return (
          <div key={plan.id} class="card">
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
              <IconBadge
                icon={plan.icon ?? { ...DEFAULT_ICON, value: 'target' }}
                size={46}
                label={plan.name}
              />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                  <div>
                    <h3 style={{ margin: 0 }}>{plan.name}</h3>
                    <div class="small mute">
                      {formatMoney(info.totalSavedInPlanCurrency, plan.currency, { masked })} of{' '}
                      {formatMoney(plan.target, plan.currency, { masked })}
                      {plan.currency !== displayCurrency &&
                        ` (≈ ${formatMoney(savedInDisplay, displayCurrency, { masked })} / ${formatMoney(targetInDisplay, displayCurrency, { masked })})`}
                      {info.targetDateLabel ? ` · by ${info.targetDateLabel}` : ''}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '2px' }}>
                    <button
                      type="button"
                      class="icon-btn"
                      aria-label={`Edit ${plan.name}`}
                      onClick={() => props.onEditPlan(plan)}
                    >
                      ✎
                    </button>
                    <button
                      type="button"
                      class="icon-btn"
                      aria-label={`Delete ${plan.name}`}
                      onClick={() => props.onDeletePlan(plan.id)}
                    >
                      ✕
                    </button>
                  </div>
                </div>

                <div class="progress-track">
                  <div class="progress-fill" style={{ width: `${info.pct}%` }} />
                </div>

                <div style={{ fontSize: '14px' }}>
                  <b>{info.pct.toFixed(0)}%</b> saved.{' '}
                  {plan.date && !info.goalReached && (
                    <>
                      To hit the date, save about{' '}
                      <b>{formatMoney(info.monthlyNeeded, plan.currency, { masked })}</b> a month.
                    </>
                  )}
                </div>
                <div class={`small ${info.onTrack ? 'good' : 'bad'}`} style={{ marginTop: '3px', fontWeight: 600 }}>
                  {trackMsg}
                </div>

                {info.linkedSavedInPlanCurrency > 0 && (
                  <div class="small mute" style={{ marginTop: '4px' }}>
                    Includes {formatMoney(info.linkedSavedInPlanCurrency, plan.currency, { masked })} from{' '}
                    {plan.linkedHoldingIds.length} linked investment
                    {plan.linkedHoldingIds.length === 1 ? '' : 's'}.
                  </div>
                )}
              </div>
            </div>

            <div class="form-grid" style={{ marginTop: '12px' }}>
              <label class="field">
                Manual saved ({plan.currency})
                <input
                  type="text"
                  inputmode="decimal"
                  value={formatNumberInputWithCommas(String(plan.saved))}
                  onChange={(e) =>
                    props.onQuickUpdatePlan(plan.id, {
                      saved: Math.max(0, parseNumericInput((e.currentTarget as HTMLInputElement).value)),
                    })
                  }
                />
              </label>
              <label class="field">
                Per month ({plan.currency})
                <input
                  type="text"
                  inputmode="decimal"
                  value={formatNumberInputWithCommas(String(plan.monthly))}
                  onChange={(e) =>
                    props.onQuickUpdatePlan(plan.id, {
                      monthly: Math.max(0, parseNumericInput((e.currentTarget as HTMLInputElement).value)),
                    })
                  }
                />
              </label>
              <label class="field">
                Rate (%/yr)
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={plan.rate}
                  onChange={(e) =>
                    props.onQuickUpdatePlan(plan.id, {
                      rate: Math.max(0, parseFloat((e.currentTarget as HTMLInputElement).value) || 0),
                    })
                  }
                />
              </label>
            </div>
          </div>
        );
      })}
    </div>
  );
}
