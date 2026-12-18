import { useMemo, useState } from 'preact/hooks';
import { CURRENCIES } from '../data/currencies';
import { createSaltedPinHash, isWebCryptoAvailable, verifySaltedPin } from '../services/pinCrypto';
import { formatRatesFreshness, getEffectiveRate, isRatesStale } from '../services/ratesProvider';
import type { AppState, CurrencyCode, ThemeMode } from '../types/finance';

export function SettingsTab(props: {
  state: AppState;
  fetchingRates: boolean;
  ratesMessage: string;
  onChangeBaseCurrency: (cur: CurrencyCode) => void;
  onUpdateSettings: (patch: Partial<AppState['settings']>) => void;
  onRefreshRates: () => void;
  onSetManualRate: (cur: CurrencyCode, rate: number | null) => void;
  onResetManualRates: () => void;
  onManageCategories: () => void;
  onOpenBackup: () => void;
  onToggleMaturityNotifications: (enabled: boolean) => void;
  onUpdatePin: (pin: AppState['pin']) => void;
}) {
  const { state } = props;
  const base = state.settings.baseCurrency;
  const [showAllCurrencies, setShowAllCurrencies] = useState(false);

  // PIN management form state
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [currentPinCheck, setCurrentPinCheck] = useState('');
  const [pinMsg, setPinMsg] = useState('');

  const usedCurrencies = useMemo(() => {
    const set = new Set<CurrencyCode>([base, state.settings.viewCurrency]);
    state.holdings.forEach((h) => set.add(h.currency));
    state.plans.forEach((p) => set.add(p.currency));
    return set;
  }, [base, state.settings.viewCurrency, state.holdings, state.plans]);

  const rateRows = useMemo(() => {
    return CURRENCIES.filter(
      (c) => c.code !== base && (showAllCurrencies || usedCurrencies.has(c.code) || c.code === 'USD' || c.code === 'EUR'),
    );
  }, [base, showAllCurrencies, usedCurrencies]);

  const handleSetPin = async (e: Event) => {
    e.preventDefault();
    setPinMsg('');
    if (state.pin.enabled) {
      const ok = await verifySaltedPin(currentPinCheck, state.pin.saltHex, state.pin.hashHex);
      if (!ok) {
        setPinMsg('Current PIN is incorrect.');
        return;
      }
    }
    if (!/^\d{4,8}$/.test(newPin)) {
      setPinMsg('PIN must be 4 to 8 digits.');
      return;
    }
    if (newPin !== confirmPin) {
      setPinMsg('PINs do not match.');
      return;
    }
    try {
      const { saltHex, hashHex } = await createSaltedPinHash(newPin);
      props.onUpdatePin({
        enabled: true,
        saltHex,
        hashHex,
        autoLockMinutes: state.pin.autoLockMinutes || 2,
      });
      setNewPin('');
      setConfirmPin('');
      setCurrentPinCheck('');
      setPinMsg('PIN lock enabled.');
    } catch (err) {
      setPinMsg(err instanceof Error ? err.message : 'Failed to set PIN.');
    }
  };

  const handleDisablePin = async () => {
    setPinMsg('');
    const ok = await verifySaltedPin(currentPinCheck, state.pin.saltHex, state.pin.hashHex);
    if (!ok) {
      setPinMsg('Enter your current PIN above to disable lock.');
      return;
    }
    props.onUpdatePin({ enabled: false, saltHex: '', hashHex: '', autoLockMinutes: 2 });
    setCurrentPinCheck('');
    setPinMsg('PIN lock removed.');
  };

  return (
    <div>
      <div class="card">
        <h2>Currency &amp; valuation</h2>
        <div class="form-grid" style={{ marginTop: '10px', marginBottom: '10px' }}>
          <label class="field">
            Home / base currency
            <select
              value={base}
              onChange={(e) => props.onChangeBaseCurrency((e.currentTarget as HTMLSelectElement).value as CurrencyCode)}
            >
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} — {c.name}
                </option>
              ))}
            </select>
          </label>
          <label class="field">
            Quick-toggle currency
            <select
              value={state.settings.viewCurrency}
              onChange={(e) =>
                props.onUpdateSettings({
                  viewCurrency: (e.currentTarget as HTMLSelectElement).value as CurrencyCode,
                })
              }
            >
              {CURRENCIES.filter((c) => c.code !== base).map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} — {c.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div class="switch-row">
          <div>
            <div style={{ fontWeight: 600 }}>Show gain in {base} (including currency move)</div>
            <div class="small mute">Uses stored deposit FX rates when available, otherwise current rate (~approx.)</div>
          </div>
          <button
            type="button"
            class="toggle-btn"
            role="switch"
            aria-checked={state.settings.showGainInBaseWithFx}
            aria-label="Toggle gain in base currency including FX movement"
            onClick={() =>
              props.onUpdateSettings({ showGainInBaseWithFx: !state.settings.showGainInBaseWithFx })
            }
          >
            <span class={`toggle-track ${state.settings.showGainInBaseWithFx ? 'on' : ''}`}>
              <span class="toggle-thumb" />
            </span>
          </button>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h2>Exchange rates (1 unit = ? {base})</h2>
            <div class={`small ${isRatesStale(state.rates) ? 'warn' : 'mute'}`}>
              {formatRatesFreshness(state.rates)} · {state.rates.providerName}
            </div>
          </div>
          <button
            type="button"
            class="btn pri sm"
            disabled={props.fetchingRates}
            onClick={props.onRefreshRates}
          >
            {props.fetchingRates ? 'Updating…' : 'Update rates'}
          </button>
        </div>

        {props.ratesMessage && (
          <p class="small mute" style={{ marginTop: 0 }}>{props.ratesMessage}</p>
        )}

        <div>
          {rateRows.map((c) => {
            const val = getEffectiveRate(state.rates, c.code);
            const isManual = c.code in state.rates.manualOverrides;
            return (
              <div
                key={c.code}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                  padding: '8px 0',
                  borderBottom: '1px solid var(--line)',
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 700 }}>
                    1 {c.code} <span class="mute small" style={{ fontWeight: 400 }}>{c.name}</span>
                  </div>
                  {isManual && <span class="pill accent">Manual override</span>}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <input
                    type="number"
                    step="0.0001"
                    min="0"
                    aria-label={`Rate for ${c.code} in ${base}`}
                    style={{ width: '120px', textAlign: 'right' }}
                    value={val}
                    onChange={(e) => {
                      const n = parseFloat((e.currentTarget as HTMLInputElement).value);
                      props.onSetManualRate(c.code, Number.isFinite(n) && n > 0 ? n : null);
                    }}
                  />
                  {isManual && (
                    <button
                      type="button"
                      class="icon-btn"
                      aria-label={`Clear manual rate for ${c.code}`}
                      onClick={() => props.onSetManualRate(c.code, null)}
                    >
                      ↺
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginTop: '10px', flexWrap: 'wrap' }}>
          <button type="button" class="btn sm" onClick={() => setShowAllCurrencies((s) => !s)}>
            {showAllCurrencies ? 'Show active currencies' : `Show all ${CURRENCIES.length - 1} currencies`}
          </button>
          {Object.keys(state.rates.manualOverrides).length > 0 && (
            <button type="button" class="btn sm" onClick={props.onResetManualRates}>
              Clear all overrides
            </button>
          )}
        </div>

        {state.rates.sourceNotice && (
          <p class="small mute" style={{ marginBottom: 0 }}>
            {state.rates.sourceNotice}. Works offline anytime using your last saved rates.
          </p>
        )}
      </div>

      <div class="card">
        <h2>Appearance &amp; preferences</h2>
        <div class="chip-row" style={{ margin: '10px 0' }}>
          {(['system', 'light', 'dark'] as ThemeMode[]).map((t) => (
            <button
              key={t}
              type="button"
              class={`chip ${state.settings.theme === t ? 'on' : ''}`}
              onClick={() => props.onUpdateSettings({ theme: t })}
            >
              Theme: {t.charAt(0).toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>

        <div class="switch-row">
          <div>
            <div style={{ fontWeight: 600 }}>Privacy mode (mask amounts)</div>
            <div class="small mute">Hide money numbers across cards, lists, and charts</div>
          </div>
          <button
            type="button"
            class="toggle-btn"
            role="switch"
            aria-checked={state.settings.privacyMode}
            aria-label="Toggle privacy mode"
            onClick={() => props.onUpdateSettings({ privacyMode: !state.settings.privacyMode })}
          >
            <span class={`toggle-track ${state.settings.privacyMode ? 'on' : ''}`}>
              <span class="toggle-thumb" />
            </span>
          </button>
        </div>

        <div class="switch-row">
          <div>
            <div style={{ fontWeight: 600 }}>Maturity reminder notifications</div>
            <div class="small mute">Local Android alerts 7 days before &amp; on maturity date</div>
          </div>
          <button
            type="button"
            class="toggle-btn"
            role="switch"
            aria-checked={state.settings.maturityNotifications}
            aria-label="Toggle maturity notifications"
            onClick={() => props.onToggleMaturityNotifications(!state.settings.maturityNotifications)}
          >
            <span class={`toggle-track ${state.settings.maturityNotifications ? 'on' : ''}`}>
              <span class="toggle-thumb" />
            </span>
          </button>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '10px' }}>
          <button type="button" class="btn" onClick={props.onManageCategories}>
            Manage categories ({state.categories.length})
          </button>
          <button type="button" class="btn pri" onClick={props.onOpenBackup}>
            Backup, restore &amp; CSV export
          </button>
        </div>
      </div>

      <div class="card">
        <h2>App PIN lock</h2>
        {!isWebCryptoAvailable() ? (
          <p class="small mute" style={{ marginBottom: 0 }}>
            PIN lock requires a secure HTTPS / Capacitor context (window.crypto.subtle).
          </p>
        ) : (
          <form onSubmit={handleSetPin}>
            <p class="small mute" style={{ marginTop: '4px' }}>
              {state.pin.enabled
                ? 'PIN lock is enabled (salted PBKDF2-SHA256 hash stored locally).'
                : 'Optionally protect your data with a 4–8 digit PIN.'}
            </p>
            <div class="form-grid" style={{ marginBottom: '10px' }}>
              {state.pin.enabled && (
                <label class="field">
                  Current PIN
                  <input
                    type="password"
                    inputmode="numeric"
                    placeholder="••••"
                    value={currentPinCheck}
                    onInput={(e) => setCurrentPinCheck((e.currentTarget as HTMLInputElement).value)}
                  />
                </label>
              )}
              <label class="field">
                {state.pin.enabled ? 'New PIN (4–8 digits)' : 'PIN (4–8 digits)'}
                <input
                  type="password"
                  inputmode="numeric"
                  placeholder="••••"
                  value={newPin}
                  onInput={(e) => setNewPin((e.currentTarget as HTMLInputElement).value)}
                />
              </label>
              <label class="field">
                Confirm PIN
                <input
                  type="password"
                  inputmode="numeric"
                  placeholder="••••"
                  value={confirmPin}
                  onInput={(e) => setConfirmPin((e.currentTarget as HTMLInputElement).value)}
                />
              </label>
            </div>
            {pinMsg && <p class="small" style={{ fontWeight: 600 }}>{pinMsg}</p>}
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button type="submit" class="btn pri sm">
                {state.pin.enabled ? 'Change PIN' : 'Enable PIN'}
              </button>
              {state.pin.enabled && (
                <button type="button" class="btn danger sm" onClick={handleDisablePin}>
                  Remove PIN
                </button>
              )}
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
