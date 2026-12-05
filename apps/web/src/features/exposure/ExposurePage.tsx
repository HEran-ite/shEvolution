/**
 * Owner: Yordi — FE-8 / FE-9 / FE-10
 * Pin / vision-board Exposure Chain · wired to /api/exposure/*
 * List fallback under 400px. Synthetic Selam data for Demo profile.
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
  SOURCE_OPTIONS,
  consentLabelFor,
  type GraphFilter,
  type GraphNode,
  type SourceKind,
} from './demoData';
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
  const [consent, setConsent] = useState(true);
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
  const fileRef = useRef<HTMLInputElement>(null);

  const selected = useMemo(
    () => nodes.find((n) => n.id === selectedId) ?? nodes[0],
    [nodes, selectedId],
  );

  function onPickSource(next: SourceKind) {
    setSource(next);
    setConsentError(null);
    setFiles([]);
    if (fileRef.current) fileRef.current.value = '';
  }

  async function onMap() {
    if (!consent) {
      setConsentError(
        'Please check the permission box above before mapping the chain.',
      );
      return;
    }

    if (source === 'screenshots' && files.length === 0) {
      setConsentError('Choose at least one screenshot (JPEG/PNG/WebP).');
      fileRef.current?.click();
      return;
    }
    if (source === 'export' && files.length === 0) {
      setConsentError('Choose a ZIP export file first.');
      fileRef.current?.click();
      return;
    }
    if (source === 'url' && !postUrl.trim()) {
      setConsentError('Paste a public post URL first.');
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
      if (source === 'url') fd.append('postUrl', postUrl.trim());
      if (source === 'demo') {
        fd.append('notes', 'Selam fictional demo profile');
      }
      for (const file of files) {
        if (source === 'export') fd.append('export', file);
        else fd.append('screenshots', file);
      }

      const { batchId: id } = await ingestExposure(fd);
      setBatchId(id);
      setStatusLine('Mapping clues…');
      const { jobId } = await analyzeExposure(id);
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
      setStatusLine(
        job.result.fallback
          ? 'Showing demo chain (model fallback).'
          : source === 'demo'
            ? 'Fictional Selam board ready.'
            : 'Chain mapped from your selection.',
      );
    } catch (err) {
      // Offline / API down → still show local Selam board so the pitch works
      setNodes(DEMO_NODES);
      setSelectedId('identity');
      setActiveInferenceId(null);
      setBatchId(null);
      setMapped(true);
      setFilter('all');
      const msg =
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Could not reach API';
      setStatusLine(`Using local demo board — ${msg}`);
      setConsentError(null);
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
      /* local UI state still updates */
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

  const accept =
    source === 'export'
      ? '.zip,application/zip'
      : 'image/jpeg,image/png,image/webp';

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
            <span className="exposure__tool-chip">
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden
              >
                <path d="M4 6h16M7 12h10M10 18h4" strokeLinecap="round" />
              </svg>
              Select Information
            </span>
            <span className="exposure__demo-badge">Demo mode</span>
          </div>
        </div>

        <div className="exposure__sources" role="list">
          {SOURCE_OPTIONS.map((opt) => (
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

        {(source === 'screenshots' || source === 'export') && (
          <div className="exposure__upload-row">
            <input
              ref={fileRef}
              type="file"
              accept={accept}
              multiple={source === 'screenshots'}
              onChange={(e) =>
                setFiles(Array.from(e.target.files ?? []).slice(0, 30))
              }
            />
            <p>
              {files.length
                ? `${files.length} file${files.length === 1 ? '' : 's'} selected`
                : source === 'export'
                  ? 'Choose a ZIP export (≤200 MB for demo: keep small).'
                  : 'Choose up to 30 screenshots (JPEG/PNG/WebP).'}
            </p>
          </div>
        )}

        {source === 'url' && (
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
            disabled={busy}
          >
            <IconHub />
            {busy ? 'Mapping…' : 'Map Exposure Chain'}
          </button>
        </div>
        {consentError ? <p className="exposure__hint">{consentError}</p> : null}
        {statusLine ? <p className="exposure__status">{statusLine}</p> : null}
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
                <h2>Pin any clue — see how the story connects</h2>
                <span className="exposure__fictional">Fictional vision board</span>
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
              <span className="exposure__block-label">What could be inferred</span>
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
          </aside>
        </section>
      ) : (
        <p className="exposure__empty">
          Choose a source, give permission, then tap Map Exposure Chain to pin
          clues on the board — fictional demo data only.
        </p>
      )}

      <section aria-labelledby="mitigation-heading">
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
