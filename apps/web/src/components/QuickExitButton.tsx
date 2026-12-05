import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { WebRoutes } from '@biruh-enat/shared';
import { lockSafeWordGate } from '../lib/safe-word-gate';
import { clearVaultPassphrase } from '../lib/vault-session';

/** FE-2: × or Esc pressed twice within 1s → replace to decoy notes <300ms */
export function QuickExitButton() {
  const { t } = useTranslation();
  const lastEsc = useRef(0);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const now = performance.now();
      if (now - lastEsc.current <= 1000) {
        exitNow();
      }
      lastEsc.current = now;
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <button
      type="button"
      className="quick-exit"
      aria-label={t('quickExit.aria')}
      title={t('quickExit.title')}
      onClick={exitNow}
    >
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        <path d="M3 3 21 21" />
        <path d="M10.6 10.7a3 3 0 0 0 4.1 4.3" />
        <path d="M9.4 5.5A9.8 9.8 0 0 1 12 5c5 0 8.5 4.3 9.7 6.2a1.2 1.2 0 0 1 0 1.3c-.5.8-1.5 2.1-2.9 3.3" />
        <path d="M6.1 6.2C4.3 7.5 3 9.2 2.3 10.4a1.2 1.2 0 0 0 0 1.3C3.5 13.7 7 18 12 18c1.1 0 2.1-.2 3-.5" />
      </svg>
      <style>{`
        .quick-exit {
          width: 2.75rem;
          height: 2.75rem;
          min-width: 44px;
          min-height: 44px;
          padding: 0;
          border-radius: 50%;
          border: 1px solid color-mix(in srgb, var(--color-outline-variant) 80%, transparent);
          background: color-mix(in srgb, var(--color-surface-lowest) 90%, transparent);
          color: var(--color-muted);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          line-height: 0;
          font-size: 1.05rem;
          flex-shrink: 0;
          box-shadow: var(--shadow-sm);
          transition: background 160ms ease, color 160ms ease, transform 160ms ease;
          -webkit-tap-highlight-color: transparent;
        }
        .quick-exit:hover {
          background: var(--color-lavender);
          color: var(--color-primary);
        }
        .quick-exit:focus-visible {
          outline: 3px solid var(--color-primary);
          outline-offset: 2px;
        }
        .quick-exit:active {
          transform: scale(0.95);
        }
        @media (prefers-reduced-motion: reduce) {
          .quick-exit {
            transition: none;
          }
          .quick-exit:active {
            transform: none;
          }
        }
      `}</style>
    </button>
  );
}

function exitNow() {
  lockSafeWordGate();
  clearVaultPassphrase();
  window.location.replace(WebRoutes.notes);
}
