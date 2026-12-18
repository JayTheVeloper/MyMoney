import { useState } from 'preact/hooks';
import { verifySaltedPin } from '../services/pinCrypto';
import type { PinConfig } from '../types/finance';

export function PinLockOverlay(props: {
  pin: PinConfig;
  onUnlock: () => void;
}) {
  const [entered, setEntered] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);

  const submitPin = async (candidate: string) => {
    if (candidate.length < 4 || checking) return;
    setChecking(true);
    const ok = await verifySaltedPin(candidate, props.pin.saltHex, props.pin.hashHex);
    setChecking(false);
    if (ok) {
      setEntered('');
      setError('');
      props.onUnlock();
    } else {
      setError('Incorrect PIN');
      setEntered('');
    }
  };

  const tapDigit = (d: string) => {
    setError('');
    if (entered.length >= 8) return;
    const next = entered + d;
    setEntered(next);
    if (next.length >= 4) {
      verifySaltedPin(next, props.pin.saltHex, props.pin.hashHex).then((ok) => {
        if (ok) {
          setEntered('');
          props.onUnlock();
        }
      });
    }
  };

  return (
    <div class="pin-overlay" role="dialog" aria-modal="true" aria-label="Unlock My Money">
      <div class="brand-mark" style={{ width: '56px', height: '56px', fontSize: '24px', borderRadius: '16px', marginBottom: '12px' }}>
        ₱
      </div>
      <h1 style={{ margin: 0, fontSize: '22px' }}>My Money is locked</h1>
      <p class="small mute" style={{ margin: '4px 0 0' }}>Enter your PIN to view your finances</p>

      <div class="pin-dots" aria-label={`${entered.length} digits entered`}>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <span key={i} class={`pin-dot ${i < entered.length ? 'filled' : ''}`} />
        ))}
      </div>

      {error && (
        <div class="small bad" style={{ marginBottom: '10px', fontWeight: 600 }}>
          {error}
        </div>
      )}

      <div class="pin-pad">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
          <button key={d} type="button" class="pin-key" onClick={() => tapDigit(d)}>
            {d}
          </button>
        ))}
        <button
          type="button"
          class="pin-key"
          aria-label="Backspace"
          onClick={() => setEntered((e) => e.slice(0, -1))}
        >
          ⌫
        </button>
        <button type="button" class="pin-key" onClick={() => tapDigit('0')}>
          0
        </button>
        <button
          type="button"
          class="pin-key"
          style={{ background: 'var(--accent)', color: 'var(--on-accent)', borderColor: 'var(--accent)' }}
          aria-label="Unlock"
          onClick={() => submitPin(entered)}
        >
          ✓
        </button>
      </div>
    </div>
  );
}
