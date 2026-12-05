/**
 * Owner: Yordi — FE-8 / FE-9 / FE-10
 * Ownership-only Exposure Chain (anti-stalking) · Demo + Social export
 */
import { useMemo, useRef, useState } from 'react';
import {
  analyzeExposure,
  ingestExposure,
  patchExposureInference,
  pollJob,
  ApiError,
} from '../../lib/api';
import {
  DEMO_NODES,
  FILTERS,
  PRIVACY_STEPS,
  consentLabelFor,
  visibleSourceOptions,
  type GraphFilter,
  type GraphNode,
  type SourceKind,
} from './demoData';
import { ENABLE_UNVERIFIED_SOURCES } from './flags';
import {
  ClueGlyph,
  IconHub,
  IconShield,
  SourceIcon,
} from './Icons';
import { chainToNodes, pickDefaultNodeId } from './mapChain';
import './exposure.css';

export function ExposurePage() {
  const [source, setSource] = useState<SourceKind>('demo');
  const [consent, setConsent] = useState(false);
  const [mapped, setMapped] = useState(false);
  const [filter, setFilter] = useState<GraphFilter>('all');
  const [selectedId, setSelectedId] = useState('identity');
  const [consentError, setConsentError] = useState<string | null>(null);
  const [fixStatus, setFixStatus] = useState<'open' | 'fixed' | 'dismissed'>(
    'open',
  );
  const [nodes, setNodes] = useState<GraphNode[]>(DEMO_NODES);
  const [batchId, setBatchId] = useState<string | null>(null);
  const [activeInferenceId, setActiveInferenceId] = useState<string | null>(
    null,
  );
  const [busy, setBusy] = useState(false);
  const [statusLine, setStatusLine] = useState<string | null>(null);
  const [postUrl, setPostUrl] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const sources = useMemo(() => visibleSourceOptions(), []);

  const selected = useMemo(
    () => nodes.find((n) => n.id === selectedId) ?? nodes[0],
    [nodes, selectedId],
  );

  function onPickSource(next: SourceKind) {
    if (
      !ENABLE_UNVERIFIED_SOURCES &&
      (next === 'url' || next === 'screenshots')
    ) {
      return;
    }
    setSource(next);
    setConsentError(null);
    setFiles([]);
    if (fileRef.current) fileRef.current.value = '';
  }

  async function onMap() {
    if (!consent) {
      setConsentError('Please tick the permission box before mapping.');
      return;
    }

    if (
      !ENABLE_UNVERIFIED_SOURCES &&
      (source === 'url' || source === 'screenshots')
    ) {
      setConsentError(
        'Only your Social export or Demo profile can be analysed.',
      );
      return;
    }

    if (source === 'export' && files.length === 0) {
      setConsentError('Choose your official Download-your-information ZIP first.');
      fileRef.current?.click();
      return;
    }
    if (ENABLE_UNVERIFIED_SOURCES && source === 'screenshots' && files.length === 0) {
      setConsentError('Choose at least one screenshot.');
      return;
    }
    if (ENABLE_UNVERIFIED_SOURCES && source === 'url' && !postUrl.trim()) {
      setConsentError('Paste a URL first.');
      return;
    }

    setConsentError(null);
    setBusy(true);
    setStatusLine('Preparing batch…');
    setFixStatus('open');

    try {
      const fd = new FormData();
      fd.append('consent', 'true');
      fd.append('source', source);
      if (ENABLE_UNVERIFIED_SOURCES && source === 'url') {
        fd.append('postUrl', postUrl.trim());
      }
      if (source === 'demo') {
        fd.append('notes', 'Selam fictional demo profile');
      }
      for (const file of files) {
        if (source === 'export') fd.append('export', file);
        else if (ENABLE_UNVERIFIED_SOURCES) fd.append('screenshots', file);
      }

      const ingested = await ingestExposure(fd);
      setBatchId(ingested.batchId);
      setExpiresAt(ingested.expiresAt);
      setStatusLine('Mapping clues…');
      const { jobId } = await analyzeExposure(ingested.batchId);
      const job = await pollJob(jobId);
      if (job.status === 'failed' || !job.result?.chain) {
        throw new Error(job.error || 'Analyze failed');
      }

      const nextNodes = chainToNodes(job.result.chain);
      const inferenceId = job.result.chain.inferences[0]?.id ?? null;
      setNodes(nextNodes.length ? nextNodes : DEMO_NODES);
      setActiveInferenceId(inferenceId);
      setSelectedId(pickDefaultNodeId(nextNodes.length ? nextNodes : DEMO_NODES));
      setFilter('all');
      setMapped(true);
      if (job.result.expiresAt) setExpiresAt(job.result.expiresAt);
      setStatusLine(
        job.result.fallback
          ? 'Showing demo chain (model fallback). Auto-deletes in 24h.'
          : source === 'demo'
            ? 'Fictional demo board ready. Results auto-delete in 24h.'
            : 'Chain mapped from your export. Results auto-delete in 24h.',
      );
    } catch (err) {
      // Demo still works offline for the pitch
      if (source === 'demo') {
        setNodes(DEMO_NODES);
        setSelectedId('identity');
        setActiveInferenceId(null);
        setBatchId(null);
        setMapped(true);
        setFilter('all');
        setExpiresAt(new Date(Date.now() + 24 * 3600 * 1000).toISOString());
        setStatusLine('Local demo board (API unreachable).');
        setConsentError(null);
      } else {
        const msg =
          err instanceof ApiError
            ? err.message
            : err instanceof Error
              ? err.message
              : 'Could not reach API';
        setConsentError(msg);
        setMapped(false);
      }
    } finally {
      setBusy(false);
    }
  }

  async function markInference(status: 'fixed' | 'dismissed') {
    setFixStatus(status);
    if (!batchId || !activeInferenceId) return;
    try {
      await patchExposureInference(activeInferenceId, { batchId, status });
    } catch {
      /* local UI still updates */
    }
  }

  function nodeVisible(node: GraphNode) {
    if (filter === 'all') return true;
    if (node.category === 'identity') return true;
    return node.category === filter;
  }

  const fragmentNodes = nodes.filter((n) => n.category !== 'identity');
  const insightNode = nodes.find((n) => n.category === 'identity');
  const midNodes = fragmentNodes.slice(1);
  const firstNode = fragmentNodes[0];

  return (
    <section className="exposure" aria-labelledby="exposure-heading">
      <header className="exposure__intro">
        <div>
          <p className="exposure__tagline">Gentle awareness, never fear</p>
          <h1 id="exposure-heading">Small details can tell a bigger story.</h1>
        </div>
        <span className="exposure__chip exposure__chip--privacy">
          <IconShield />
          Analyzes only what you select
        </span>
      </header>

      <section className="exposure__panel" aria-labelledby="input-heading">
        <div className="exposure__panel-head">
          <div>
            <h2 id="input-heading">Choose what to review</h2>
            <p>
              Select a source below. Nothing is processed until you confirm
              permission.
            </p>
          </div>
          <div className="exposure__panel-tools">
            <span className="exposure__demo-badge">Demo mode</span>
          </div>
        </div>

        <div className="exposure__sources" role="list">
          {sources.map((opt) => (
            <button
              key={opt.id}
              type="button"
              role="listitem"
              className={`exposure__source${source === opt.id ? ' is-selected' : ''}`}
              aria-pressed={source === opt.id}
              onClick={() => onPickSource(opt.id)}
            >
              <span className="exposure__source-icon" aria-hidden>
                <SourceIcon kind={opt.id} />
              </span>
              <span className="exposure__source-copy">
                <strong>{opt.title}</strong>
                <span>{opt.subtitle}</span>
              </span>
            </button>
          ))}
        </div>

        <p className="exposure__owner-note">
          To protect you, we only analyse your own account data. Only the
          account owner can download it.
        </p>

        {source === 'export' && (
          <div className="exposure__upload-row">
            <input
              ref={fileRef}
              type="file"
              accept=".zip,application/zip"
              onChange={(e) =>
                setFiles(Array.from(e.target.files ?? []).slice(0, 1))
              }
            />
            <p>
              {files.length
                ? `${files[0].name} selected`
                : 'Upload the ZIP from the platform’s official “Download your information”.'}
            </p>
          </div>
        )}

        {ENABLE_UNVERIFIED_SOURCES && source === 'screenshots' && (
          <div className="exposure__upload-row">
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={(e) =>
                setFiles(Array.from(e.target.files ?? []).slice(0, 30))
              }
            />
            <p>
              {files.length
                ? `${files.length} file(s) selected`
                : 'Choose up to 30 screenshots (JPEG/PNG/WebP).'}
            </p>
          </div>
        )}

        {ENABLE_UNVERIFIED_SOURCES && source === 'url' && (
          <label className="exposure__url-row">
            <span>Public post URL</span>
            <input
              type="url"
              placeholder="https://…"
              value={postUrl}
              onChange={(e) => setPostUrl(e.target.value)}
            />
          </label>
        )}

        <div className="exposure__consent-row">
          <label className="exposure__consent">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => {
                setConsent(e.target.checked);
                setConsentError(null);
              }}
            />
            <span>{consentLabelFor(source)}</span>
          </label>
          <button
            type="button"
            className="exposure__run"
            onClick={onMap}
            disabled={busy || !consent}
            aria-disabled={busy || !consent}
          >
            <IconHub />
            {busy ? 'Mapping…' : 'Map Exposure Chain'}
          </button>
        </div>
        {consentError ? <p className="exposure__hint">{consentError}</p> : null}
        {statusLine ? <p className="exposure__status">{statusLine}</p> : null}
        {expiresAt ? (
          <p className="exposure__status">
            Results expire {new Date(expiresAt).toLocaleString()} (24h
            auto-delete).
          </p>
        ) : null}
      </section>

      {mapped && selected ? (
        <section className="exposure__stage" aria-label="Exposure results">
          <div className="exposure__graph-card">
            <div className="exposure__toolbar">
              <div
                className="exposure__filters"
                role="group"
                aria-label="Filter board pins"
              >
                {FILTERS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    className={`exposure__pill${filter === f.id ? ' is-active' : ''}`}
                    onClick={() => setFilter(f.id)}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="exposure__reset"
                onClick={() => {
                  setFilter('all');
                  setSelectedId(pickDefaultNodeId(nodes));
                  setFixStatus('open');
                }}
              >
                Reset view
              </button>
            </div>

            <div className="exposure__board">
              <div className="exposure__board-frame" aria-hidden />
              <div className="exposure__board-head">
                <h2>Pin any clue — see how patterns connect</h2>
                <span className="exposure__fictional">Risk patterns only</span>
              </div>

              <svg
                className="exposure__yarn"
                viewBox="0 0 800 420"
                fill="none"
                preserveAspectRatio="none"
                aria-hidden
              >
                <path
                  d="M170 130 C 250 110, 280 95, 360 105"
                  stroke="#7c3aed"
                  strokeWidth="2.2"
                  strokeDasharray="3 7"
                  opacity="0.85"
                />
                <path
                  d="M170 150 C 240 190, 280 260, 360 280"
                  stroke="#6d28d9"
                  strokeWidth="2.2"
                  opacity="0.75"
                />
                <path
                  d="M460 110 C 540 120, 560 190, 620 200"
                  stroke="#6d28d9"
                  strokeWidth="2.4"
                  opacity="0.8"
                />
                <path
                  d="M460 290 C 530 270, 560 220, 620 210"
                  stroke="#8b5cf6"
                  strokeWidth="2.2"
                  strokeDasharray="2 6"
                  opacity="0.8"
                />
                <path
                  d="M460 190 C 520 195, 560 205, 620 205"
                  stroke="#246358"
                  strokeWidth="2.2"
                  strokeDasharray="5 5"
                  opacity="0.7"
                />
              </svg>

              <div className="exposure__pins">
                <div className="exposure__col exposure__col--start">
                  {firstNode ? (
                    <PinCard
                      node={firstNode}
                      active={selectedId === firstNode.id}
                      dim={!nodeVisible(firstNode)}
                      onSelect={setSelectedId}
                    />
                  ) : null}
                </div>
                <div className="exposure__col exposure__col--mid">
                  {midNodes.map((node) => (
                    <PinCard
                      key={node.id}
                      node={node}
                      active={selectedId === node.id}
                      dim={!nodeVisible(node)}
                      onSelect={setSelectedId}
                    />
                  ))}
                </div>
                <div className="exposure__col exposure__col--end">
                  {insightNode ? (
                    <PinCard
                      node={insightNode}
                      active={selectedId === insightNode.id}
                      dim={!nodeVisible(insightNode)}
                      onSelect={setSelectedId}
                      featured
                    />
                  ) : null}
                </div>
              </div>
            </div>

            <div className="exposure__list" aria-label="Exposure clues list">
              {nodes.filter(nodeVisible).map((node) => (
                <button
                  key={node.id}
                  type="button"
                  className={`exposure__list-item${selectedId === node.id ? ' is-active' : ''}`}
                  onClick={() => setSelectedId(node.id)}
                >
                  <span className="exposure__list-glyph" aria-hidden>
                    <ClueGlyph category={node.category} />
                  </span>
                  <span>
                    <strong>
                      {node.label}: {node.title}
                    </strong>
                    <span>{node.subtitle}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>

          <aside className="exposure__insight" aria-labelledby="insight-heading">
            <div className="exposure__insight-head">
              <h2 id="insight-heading">Insight detail</h2>
              <span
                className={`exposure__risk is-${selected.insight.riskLevel}`}
              >
                {selected.insight.risk}
              </span>
            </div>

            <div className="exposure__block">
              <span className="exposure__block-label">Risk pattern</span>
              <p>{selected.insight.inferred}</p>
            </div>

            <div className="exposure__why">
              <span>Why the connection matters</span>
              <p>{selected.insight.why}</p>
            </div>

            <div className="exposure__block exposure__block--fix">
              <span className="exposure__block-label">Suggested improvement</span>
              <p>{selected.insight.fix}</p>
            </div>

            <div className="exposure__actions">
              <button
                type="button"
                className="exposure__btn"
                disabled={fixStatus === 'fixed'}
                onClick={() => markInference('fixed')}
              >
                {fixStatus === 'fixed' ? 'Marked done' : 'Done'}
              </button>
              <button
                type="button"
                className="exposure__btn exposure__btn--ghost"
                disabled={fixStatus === 'dismissed'}
                onClick={() => markInference('dismissed')}
              >
                {fixStatus === 'dismissed' ? 'Dismissed' : 'Not relevant'}
              </button>
            </div>
            {/* No download / export / share / copy — results stay on-device session only */}
          </aside>
        </section>
      ) : (
        <p className="exposure__empty">
          Choose Demo profile or your Social export, tick permission, then Map
          Exposure Chain.
        </p>
      )}

      <section
        className="exposure__mitigation"
        aria-labelledby="mitigation-heading"
      >
        <div className="exposure__steps-head">
          <h2 id="mitigation-heading">Gentle privacy steps</h2>
        </div>
        <div className="exposure__steps">
          {PRIVACY_STEPS.map((step) => (
            <details key={step.id} className="exposure__step">
              <summary>
                <span className="exposure__step-title">
                  <span className="exposure__step-icon" aria-hidden>
                    <ClueGlyph category={step.glyph} />
                  </span>
                  {step.title}
                </span>
                <span aria-hidden>▾</span>
              </summary>
              <p>{step.body}</p>
            </details>
          ))}
        </div>
      </section>
    </section>
  );
}

function PinCard({
  node,
  active,
  dim,
  featured,
  onSelect,
}: {
  node: GraphNode;
  active: boolean;
  dim: boolean;
  featured?: boolean;
  onSelect: (id: string) => void;
}) {
  return (
    <button
      type="button"
      className={`exposure__pin${featured ? ' is-featured' : ''} tone-${node.tone}${active ? ' is-active' : ''}${dim ? ' is-dim' : ''}`}
      style={{
        ['--tilt' as string]: `${node.tilt}deg`,
        ['--pin' as string]: node.pin,
      }}
      onClick={() => onSelect(node.id)}
      aria-pressed={active}
    >
      <span className="exposure__thumbtack" aria-hidden />
      <span className="exposure__pin-media" aria-hidden>
        <ClueGlyph category={node.category} />
      </span>
      <span className="exposure__pin-kicker">{node.label}</span>
      <strong>{node.title}</strong>
      <p>{node.subtitle}</p>
    </button>
  );
}
