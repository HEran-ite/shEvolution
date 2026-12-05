import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { WebRoutes } from '@biruh-enat/shared';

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
      <span aria-hidden>👁‍🗨</span>
      <style>{`
        .quick-exit {
          width: 2.5rem;
          height: 2.5rem;
          border-radius: 9999px;
          border: 1px solid var(--color-outline-variant);
          background: var(--color-surface-low);
          color: var(--color-muted);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          line-height: 1;
          font-size: 1.05rem;
          flex-shrink: 0;
          -webkit-tap-highlight-color: transparent;
        }
        .quick-exit:hover {
          background: var(--color-lavender);
          color: var(--color-primary);
        }
      `}</style>
    </button>
  );
}

function exitNow() {
  window.location.replace(WebRoutes.notes);
}
