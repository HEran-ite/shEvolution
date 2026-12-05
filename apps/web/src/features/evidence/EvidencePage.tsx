/** Owner: Zeni — FE-11 / FE-12 · see docs/features/F2-evidence.md */
import { Outlet } from 'react-router-dom';
import { clearVaultPassphrase } from '../../lib/vault-session';
import { useVaultSession } from './useVaultSession';
import './evidence.css';

/**
 * Simple vault shell. Actions live on the Files home cards (Save / Sync / Pack).
 */
export function EvidencePage() {
  const { unlocked } = useVaultSession();

  return (
    <section className="evidence-page">
      <header className="evidence-page__header">
        <div>
          <h1>Evidence</h1>
          <p className="evidence-page__intro">
            Your private locked folder. One secret phrase. We never see what is inside.
          </p>
        </div>

        {unlocked ? (
          <div className="evidence-vault-status">
            <span className="evidence-vault-status__badge" aria-live="polite">
              Phrase remembered here
            </span>
            <button
              className="evidence-button evidence-button--quiet"
              type="button"
              onClick={() => clearVaultPassphrase()}
            >
              Forget phrase on this phone
            </button>
          </div>
        ) : null}
      </header>

      <div className="evidence-page__content">
        <Outlet />
      </div>
    </section>
  );
}
