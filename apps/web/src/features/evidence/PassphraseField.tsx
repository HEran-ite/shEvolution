import { useId, useState } from 'react';

type PassphraseFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  hint?: string;
  autoComplete?: string;
  disabled?: boolean;
  minLength?: number;
};

function EyeOpenIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.75" />
    </svg>
  );
}

function EyeOffIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M3 3l18 18M10.6 10.7a3 3 0 0 0 4.1 4.3M9.4 5.5A9.8 9.8 0 0 1 12 5c5 0 8.5 4.3 9.7 6.2a1.2 1.2 0 0 1 0 1.3c-.5.8-1.5 2.1-2.9 3.3M6.1 6.2C4.3 7.5 3 9.2 2.3 10.4a1.2 1.2 0 0 0 0 1.3C3.5 13.7 7 18 12 18c1.1 0 2.1-.2 3-.5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Password field with a glance toggle (eye) — FE-11 vault passphrase. */
export function PassphraseField({
  label,
  value,
  onChange,
  placeholder = 'At least 6 characters',
  hint,
  autoComplete = 'new-password',
  disabled = false,
  minLength = 6,
}: PassphraseFieldProps) {
  const inputId = useId();
  const [visible, setVisible] = useState(false);

  return (
    <div className="evidence-passphrase">
      <label htmlFor={inputId}>{label}</label>
      <div className="evidence-passphrase__control">
        <input
          id={inputId}
          type={visible ? 'text' : 'password'}
          value={value}
          minLength={minLength}
          autoComplete={autoComplete}
          disabled={disabled}
          placeholder={placeholder}
          onChange={(event) => onChange(event.target.value)}
        />
        <button
          type="button"
          className="evidence-passphrase__toggle"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? 'Hide passphrase' : 'Show passphrase'}
          aria-pressed={visible}
          title={visible ? 'Hide passphrase' : 'Show passphrase to check it'}
          disabled={disabled}
        >
          {visible ? <EyeOffIcon /> : <EyeOpenIcon />}
        </button>
      </div>
      {hint ? <small>{hint}</small> : null}
    </div>
  );
}
