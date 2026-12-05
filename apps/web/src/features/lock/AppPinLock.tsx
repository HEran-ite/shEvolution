/**
 * FE-3 App lock (minimal): 4–6 digit PIN on launch.
 * Quick-exit decoy `/notes` stays outside this gate.
 * Demo: create a PIN once, then unlock each session.
 */
import {
  FormEvent,
  type ReactNode,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { QuickExitButton } from '../../components/QuickExitButton';

const PIN_KEY = 'shevolution_app_pin';
const UNLOCK_KEY = 'shevolution_pin_unlocked';
const FAILS_KEY = 'shevolution_pin_fails';
const LOCKUNTIL_KEY = 'shevolution_pin_lockuntil';

type Mode = 'create' | 'confirm' | 'unlock' | 'locked';

export function AppPinLock({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const [mode, setMode] = useState<Mode>('unlock');
  const [draft, setDraft] = useState('');
  const [pendingCreate, setPendingCreate] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [lockUntil, setLockUntil] = useState(0);

  useEffect(() => {
    const existing = localStorage.getItem(PIN_KEY);
    const sessionOk = sessionStorage.getItem(UNLOCK_KEY) === '1';
    const until = Number(localStorage.getItem(LOCKUNTIL_KEY) || 0);
    setLockUntil(until);
    if (until > Date.now()) {
      setMode('locked');
      setUnlocked(false);
    } else if (!existing) {
      setMode('create');
      setUnlocked(false);
    } else if (sessionOk) {
      setUnlocked(true);
    } else {
      setMode('unlock');
      setUnlocked(false);
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (mode !== 'locked') return;
    const id = window.setInterval(() => {
      if (Date.now() >= lockUntil) {
        localStorage.removeItem(LOCKUNTIL_KEY);
        localStorage.setItem(FAILS_KEY, '0');
        setMode(localStorage.getItem(PIN_KEY) ? 'unlock' : 'create');
        setError(null);
      }
    }, 500);
    return () => window.clearInterval(id);
  }, [mode, lockUntil]);

  const lockSecondsLeft = useMemo(() => {
    if (mode !== 'locked') return 0;
    return Math.max(0, Math.ceil((lockUntil - Date.now()) / 1000));
  }, [mode, lockUntil]);

  if (!ready) return null;
  if (unlocked) return <>{children}</>;

  function registerFail() {
    const fails = Number(localStorage.getItem(FAILS_KEY) || 0) + 1;
    localStorage.setItem(FAILS_KEY, String(fails));
    if (fails >= 5) {
      const until = Date.now() + 60_000;
      localStorage.setItem(LOCKUNTIL_KEY, String(until));
      setLockUntil(until);
      setMode('locked');
      setError('Too many attempts. Try again in 60 seconds.');
      setDraft('');
      return;
    }
    setError(`Wrong PIN. ${5 - fails} tries left.`);
    setDraft('');
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (mode === 'locked') return;
    if (!/^\d{4,6}$/.test(draft)) {
      setError('Use 4–6 digits.');
      return;
    }

    if (mode === 'create') {
      setPendingCreate(draft);
      setDraft('');
      setMode('confirm');
      return;
    }

    if (mode === 'confirm') {
      if (draft !== pendingCreate) {
        setError('PINs did not match. Try again.');
        setPendingCreate('');
        setDraft('');
        setMode('create');
        return;
      }
      localStorage.setItem(PIN_KEY, draft);
      localStorage.setItem(FAILS_KEY, '0');
      sessionStorage.setItem(UNLOCK_KEY, '1');
      setUnlocked(true);
      return;
    }

    // unlock
    const saved = localStorage.getItem(PIN_KEY);
    if (draft === saved) {
      localStorage.setItem(FAILS_KEY, '0');
      sessionStorage.setItem(UNLOCK_KEY, '1');
      setUnlocked(true);
      return;
    }
    registerFail();
  }

  const title =
    mode === 'create'
      ? 'Create app PIN'
      : mode === 'confirm'
        ? 'Confirm PIN'
        : mode === 'locked'
          ? 'Locked'
          : 'Enter PIN';

  return (
    <div className="pin-lock">
      <div className="pin-lock__exit">
        <QuickExitButton />
      </div>
      <form className="pin-lock__card" onSubmit={onSubmit}>
        <p className="pin-lock__eyebrow">Daily Notes</p>
        <h1>{title}</h1>
        <p className="pin-lock__hint">
          {mode === 'create'
            ? 'Protect Exposure and other screens with a 4–6 digit PIN (FE-3).'
            : mode === 'locked'
              ? `Wait ${lockSecondsLeft}s`
              : 'Unlock to continue. Quick Exit still opens the decoy notes screen.'}
        </p>
        {mode !== 'locked' ? (
          <input
            className="pin-lock__input"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="\d{4,6}"
            maxLength={6}
            value={draft}
            onChange={(e) =>
              setDraft(e.target.value.replace(/\D/g, '').slice(0, 6))
            }
            aria-label="PIN"
            autoFocus
          />
        ) : null}
        {error ? <p className="pin-lock__error">{error}</p> : null}
        {mode !== 'locked' ? (
          <button type="submit" className="pin-lock__btn">
            {mode === 'unlock' ? 'Unlock' : 'Continue'}
          </button>
        ) : null}
      </form>
      <style>{pinCss}</style>
    </div>
  );
}

const pinCss = `
.pin-lock {
  position: relative;
  min-height: 100dvh;
  display: grid;
  place-items: center;
  padding: 1.25rem;
  color: var(--color-on-surface, #1e1633);
  background:
    radial-gradient(110% 70% at 50% -5%, rgb(124 58 237 / 12%), transparent 55%),
    var(--color-bg, #faf8ff);
}
.pin-lock__exit {
  position: absolute;
  top: max(0.75rem, env(safe-area-inset-top));
  right: max(0.75rem, env(safe-area-inset-right));
}
.pin-lock__card {
  width: min(100%, 22rem);
  padding: 1.55rem 1.4rem;
  border-radius: 1.25rem;
  border: 1px solid color-mix(in srgb, var(--color-outline-variant, #ddd6fe) 80%, transparent);
  background: color-mix(in srgb, #fff 92%, transparent);
  box-shadow: 0 12px 36px rgb(30 22 51 / 12%);
  backdrop-filter: blur(12px);
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
}
.pin-lock__eyebrow {
  margin: 0;
  font-size: 0.75rem;
  font-weight: 650;
  letter-spacing: 0.02em;
  color: var(--color-primary, #6d28d9);
}
.pin-lock__card h1 {
  margin: 0;
  font-family: var(--font-display, Georgia, serif);
  font-size: clamp(1.35rem, 5vw, 1.55rem);
  letter-spacing: -0.02em;
  color: var(--color-primary, #6d28d9);
}
.pin-lock__hint {
  margin: 0;
  font-size: 0.85rem;
  color: var(--color-muted, #52476b);
  line-height: 1.45;
}
.pin-lock__input {
  letter-spacing: 0.4em;
  text-align: center;
  font-size: 1.35rem;
  padding: 0.85rem;
  border-radius: 14px;
  border: 1px solid var(--color-outline-variant, #ddd6fe);
  background: #fff;
}
.pin-lock__btn {
  min-height: 3rem;
  border: none;
  border-radius: 9999px;
  background: linear-gradient(145deg, #7c3aed, #6d28d9);
  color: #fff;
  font-weight: 650;
  cursor: pointer;
  box-shadow: 0 10px 24px rgb(109 40 217 / 22%);
}
.pin-lock__error {
  margin: 0;
  color: #9e2a2b;
  font-size: 0.8rem;
}
`;
