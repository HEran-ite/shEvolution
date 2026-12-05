import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  EvidenceRoutes,
  WebRoutes,
  type EvidenceMetadata,
} from '@biruh-enat/shared';
import { useAuth } from '../auth/hooks/useAuth';
import {
  EVIDENCE_SOURCE_LABELS,
  evidenceRepository,
  type VaultPersistence,
  type VaultPersistenceReason,
} from './evidenceRepository';

type EvidenceFilter = 'all' | 'recording' | 'other';

function formatWhen(value?: string) {
  if (!value) return '';
  return new Date(value).toLocaleString();
}

function kindLabel(item: EvidenceMetadata) {
  if (item.source === 'recording') return 'From Sync';
  return EVIDENCE_SOURCE_LABELS[item.source];
}

export function EvidenceIndexPage() {
  const { user, isAuthenticated } = useAuth();
  const [items, setItems] = useState<EvidenceMetadata[]>([]);
  const [persistence, setPersistence] = useState<VaultPersistence>('memory');
  const [persistenceReason, setPersistenceReason] =
    useState<VaultPersistenceReason>('anonymous');
  const [apiSignedIn, setApiSignedIn] = useState(false);
  const [filter, setFilter] = useState<EvidenceFilter>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();
  const [deletingId, setDeletingId] = useState<string>();
  const [reloadKey, setReloadKey] = useState(0);

  const loadItems = useCallback(async () => {
    setLoading(true);
    setError(undefined);
    try {
      const result = await evidenceRepository.list();
      setItems(result.items);
      setPersistence(result.persistence);
      setPersistenceReason(result.persistenceReason);
      setApiSignedIn(result.apiSignedIn);
    } catch (loadError) {
      setItems([]);
      const unauthorized =
        loadError &&
        typeof loadError === 'object' &&
        'status' in loadError &&
        (loadError as { status?: number }).status === 401;
      setError(
        unauthorized
          ? 'Sign in under Account to open your saved vault.'
          : 'Could not reach the server. Make sure the API is running, then try again.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Reload when auth settles so JWT is attached and the right vault is listed.
    void loadItems();
  }, [loadItems, reloadKey, user?.id]);

  const filteredItems = useMemo(() => {
    if (filter === 'all') return items;
    if (filter === 'recording') return items.filter((i) => i.source === 'recording');
    return items.filter((i) => i.source !== 'recording');
  }, [filter, items]);

  async function handleDelete(item: EvidenceMetadata) {
    if (!window.confirm(`Delete “${item.fileName}”? This cannot be undone.`)) return;
    setDeletingId(item.id);
    try {
      await evidenceRepository.remove(item.id);
      setItems((current) => current.filter((entry) => entry.id !== item.id));
    } catch {
      setError('Could not delete that file.');
    } finally {
      setDeletingId(undefined);
    }
  }

  return (
    <section className="evidence-stack" aria-labelledby="evidence-home-title">
      <h2 id="evidence-home-title" className="evidence-visually-hidden">
        Your evidence files
      </h2>

      <div className="evidence-easy-actions" aria-label="What do you want to do?">
        <Link className="evidence-easy-card evidence-easy-card--primary" to={EvidenceRoutes.add}>
          <strong>1. Save a file</strong>
          <span>Photo, PDF, or recording — locked before it leaves your phone.</span>
        </Link>
        <Link className="evidence-easy-card" to={WebRoutes.sos}>
          <strong>2. Record with Sync</strong>
          <span>Turn on “Also save in Evidence” and use the same secret phrase.</span>
        </Link>
        <Link className="evidence-easy-card" to={EvidenceRoutes.pack}>
          <strong>3. Make a pack</strong>
          <span>Pick files for a PDF you can give a lawyer.</span>
        </Link>
      </div>

      <p
        className={`evidence-persist-banner${
          persistence === 'supabase' ? ' evidence-persist-banner--ok' : ''
        }`}
        role="status"
      >
        {persistence === 'supabase' ? (
          <>
            <strong>Kept safely.</strong> Signed in as {user?.email || 'you'} — locked files stay after
            restarts.
          </>
        ) : persistenceReason === 'no_service_role' ? (
          <>
            <strong>Key not loaded by API yet.</strong> Add{' '}
            <code>SUPABASE_SERVICE_ROLE_KEY</code> to <code>apps/api/.env</code>, then{' '}
            <strong>restart the API</strong> (editing .env alone does nothing). Also run the Evidence
            SQL migration once.
          </>
        ) : persistenceReason === 'schema_missing' ? (
          <>
            <strong>Vault tables not created yet.</strong> Run{' '}
            <code>supabase/migrations/20261205150000_evidence_vault.sql</code> in the Supabase SQL
            editor (creates <code>evidence_items</code>, <code>custody_log</code>, and the{' '}
            <code>vault</code> bucket). Until then, saves stay temporary in API memory.
          </>
        ) : isAuthenticated && !apiSignedIn ? (
          <>
            <strong>Browser signed in, API still anonymous.</strong> Soft-refresh the page so your
            session token reaches Evidence. Then Save again.
          </>
        ) : (
          <>
            <strong>Temporary for now.</strong> Tap <Link to={WebRoutes.login}>Account / Sign in</Link>{' '}
            so your vault is tied to you.
          </>
        )}
      </p>

      <div className="evidence-list-toolbar">
        <h3 className="evidence-list-toolbar__title">Your files</h3>
        <div className="evidence-filter-list" aria-label="Show">
          {(
            [
              { value: 'all', label: 'All' },
              { value: 'recording', label: 'From Sync' },
              { value: 'other', label: 'Uploads' },
            ] as const
          ).map((option) => (
            <button
              key={option.value}
              type="button"
              className={`evidence-filter${filter === option.value ? ' is-active' : ''}`}
              aria-pressed={filter === option.value}
              onClick={() => setFilter(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="evidence-state" role="status">
          <div>
            <h3>Loading…</h3>
            <p>Checking your locked files.</p>
          </div>
        </div>
      ) : error ? (
        <div className="evidence-state evidence-state--error" role="alert">
          <div>
            <h3>Something went wrong</h3>
            <p>{error}</p>
            <button
              className="evidence-button evidence-button--quiet"
              type="button"
              onClick={() => setReloadKey((k) => k + 1)}
            >
              Try again
            </button>
          </div>
        </div>
      ) : items.length === 0 ? (
        <div className="evidence-state">
          <div>
            <h3>No files yet</h3>
            <p>Start with step 1 or 2 above. You will need one secret phrase — write it down offline.</p>
            <Link className="evidence-button evidence-button--primary" to={EvidenceRoutes.add}>
              Save a file
            </Link>
          </div>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="evidence-state">
          <div>
            <h3>Nothing in this view</h3>
            <button
              className="evidence-button evidence-button--quiet"
              type="button"
              onClick={() => setFilter('all')}
            >
              Show all
            </button>
          </div>
        </div>
      ) : (
        <ul className="evidence-simple-list">
          {filteredItems.map((item) => (
            <li key={item.id} className="evidence-simple-item">
              <div className="evidence-simple-item__main">
                <Link className="evidence-simple-item__title" to={EvidenceRoutes.detail(item.id)}>
                  {item.fileName}
                </Link>
                <p className="evidence-simple-item__meta">
                  {kindLabel(item)}
                  {item.receivedAt ? ` · ${formatWhen(item.receivedAt)}` : ''}
                </p>
              </div>
              <div className="evidence-simple-item__actions">
                <Link
                  className="evidence-button evidence-button--primary"
                  to={EvidenceRoutes.detail(item.id)}
                >
                  Open
                </Link>
                <button
                  className="evidence-button evidence-button--danger"
                  type="button"
                  disabled={deletingId === item.id}
                  onClick={() => void handleDelete(item)}
                >
                  {deletingId === item.id ? '…' : 'Delete'}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <p className="evidence-easy-foot">
        Tip: “Forget phrase on this phone” only clears the phrase from this tab. Your locked files stay.
        Nobody can open them without the phrase — including us.
      </p>
    </section>
  );
}
