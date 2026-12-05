import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { EvidenceRoutes, type EvidenceMetadata } from '@biruh-enat/shared';
import { EvidenceBackLink } from './EvidenceBackLink';
import { EvidenceLocalPreview } from './EvidenceLocalPreview';
import { EVIDENCE_SOURCE_LABELS, evidenceRepository } from './evidenceRepository';

export function EvidenceDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [item, setItem] = useState<EvidenceMetadata>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [showTech, setShowTech] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(false);

    if (!id) {
      setLoading(false);
      setError(true);
      return () => {
        active = false;
      };
    }

    void evidenceRepository
      .get(id)
      .then((nextItem) => {
        if (active) setItem(nextItem);
      })
      .catch(() => {
        if (active) setError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  async function handleDelete() {
    if (!item) return;
    if (!window.confirm(`Delete “${item.fileName}”? This cannot be undone.`)) return;

    setDeleting(true);
    setDeleteError('');
    try {
      await evidenceRepository.remove(item.id);
      navigate(EvidenceRoutes.root, { replace: true });
    } catch {
      setDeleteError('Could not delete that file.');
      setDeleting(false);
    }
  }

  if (loading) {
    return (
      <section className="evidence-stack" role="status">
        <EvidenceBackLink to={EvidenceRoutes.root} label="Back to files" />
        <div className="evidence-state">
          <div>
            <h2>Loading…</h2>
          </div>
        </div>
      </section>
    );
  }

  if (error || !item) {
    return (
      <section className="evidence-stack" role="alert">
        <EvidenceBackLink to={EvidenceRoutes.root} label="Back to files" />
        <div className="evidence-state evidence-state--error">
          <div>
            <h2>File not found</h2>
            <p>It may have been deleted, or lost after a server restart (temporary mode).</p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="evidence-stack" aria-labelledby="evidence-detail-title">
      <div className="evidence-section-heading">
        <div>
          <div className="evidence-back-row">
            <EvidenceBackLink to={EvidenceRoutes.root} label="Back to files" />
          </div>
          <h2 id="evidence-detail-title">{item.fileName}</h2>
          <p className="evidence-section-heading__supporting">
            {EVIDENCE_SOURCE_LABELS[item.source]} · saved{' '}
            {new Date(item.receivedAt).toLocaleString()}
          </p>
        </div>
      </div>

      <div className="evidence-panel">
        <p className="evidence-detail-lead">
          This file is still locked on the server. Unlock it below to open it on this phone only.
        </p>

        <EvidenceLocalPreview item={item} />

        <details
          className="evidence-tech-details"
          open={showTech}
          onToggle={(event) => setShowTech((event.target as HTMLDetailsElement).open)}
        >
          <summary>Technical details (optional)</summary>
          <dl className="evidence-detail-grid">
            <div>
              <dt>Type</dt>
              <dd>{item.mime}</dd>
            </div>
            <div>
              <dt>Size</dt>
              <dd>
                {item.sizeBytes === undefined ? '—' : `${item.sizeBytes} bytes`}
              </dd>
            </div>
            <div className="evidence-detail-grid__wide">
              <dt>SHA-256</dt>
              <dd className="evidence-meta__hash">{item.sha256}</dd>
            </div>
            <div className="evidence-detail-grid__wide">
              <dt>Chain hash</dt>
              <dd className="evidence-meta__hash">{item.chainHash ?? '—'}</dd>
            </div>
          </dl>
        </details>

        {deleteError && (
          <p className="evidence-upload-status evidence-upload-status--error" role="alert">
            {deleteError}
          </p>
        )}

        <div className="evidence-button-row">
          <Link className="evidence-button evidence-button--quiet" to={EvidenceRoutes.history(item.id)}>
            History
          </Link>
          <Link className="evidence-button evidence-button--quiet" to={EvidenceRoutes.pack}>
            Add to pack
          </Link>
          <button
            className="evidence-button evidence-button--danger"
            type="button"
            disabled={deleting}
            onClick={() => void handleDelete()}
          >
            {deleting ? 'Deleting…' : 'Delete'}
          </button>
        </div>
      </div>
    </section>
  );
}
