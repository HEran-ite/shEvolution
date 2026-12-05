/**
 * Owner: Yordi — FE-8 / FE-9 / FE-10
 * Pin / vision-board Exposure Chain · wired to /api/exposure/*
 * List fallback under 400px. Synthetic Selam data for Demo profile.
 */
import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  analyzeExposure,
  ingestExposure,
  patchExposureInference,
  pollJob,
  ApiError,
} from '../../lib/api';
import {
  DEMO_NODES,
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
  const { t } = useTranslation();
  const [source, setSource] = useState<SourceKind>('demo');
  const [consent, setConsent] = useState(true);
  const [mapped, setMapped] = useState(false);
  const [filter, setFilter] = useState<GraphFilter>('all');
  const [selectedId, setSelectedId] = useState('identity');
  const [consentError, setConsentError] = useState<string | null>(null);

  const sourceOptions: Array<{
    id: SourceKind;
    title: string;
    subtitle: string;
  }> = [
    {
      id: 'export',
      title: t('exposure.sourceExport'),
      subtitle: t('exposure.sourceExportSub'),
    },
    {
      id: 'screenshots',
      title: t('exposure.sourceScreenshots'),
      subtitle: t('exposure.sourceScreenshotsSub'),
    },
    {
      id: 'url',
      title: t('exposure.sourceUrl'),
      subtitle: t('exposure.sourceUrlSub'),
    },
    {
      id: 'demo',
      title: t('exposure.sourceDemo'),
      subtitle: t('exposure.sourceDemoSub'),
    },
  ];

  const filters: Array<{ id: GraphFilter; label: string }> = [
    { id: 'all', label: t('exposure.filterAll') },
    { id: 'post', label: t('exposure.filterPosts') },
    { id: 'location', label: t('exposure.filterLocation') },
    { id: 'routine', label: t('exposure.filterRoutine') },
    { id: 'workplace', label: t('exposure.filterWorkplace') },
  ];

  const privacySteps = [
    {
      id: 'location-tags',
      title: t('exposure.stepLocationTitle'),
      body: t('exposure.stepLocationBody'),
      glyph: 'location' as const,
    },
    {
      id: 'profile',
      title: t('exposure.stepProfileTitle'),
      body: t('exposure.stepProfileBody'),
      glyph: 'workplace' as const,
    },
    {
      id: 'old-posts',
      title: t('exposure.stepOldPostsTitle'),
      body: t('exposure.stepOldPostsBody'),
      glyph: 'post' as const,
    },
    {
      id: 'routine',
      title: t('exposure.stepRoutineTitle'),
      body: t('exposure.stepRoutineBody'),
      glyph: 'routine' as const,
    },
  ];

  function consentLabelFor(kind: SourceKind): string {
    switch (kind) {
      case 'export':
        return t('exposure.consentExport');
      case 'screenshots':
        return t('exposure.consentScreenshots');
      case 'url':
        return t('exposure.consentUrl');
      case 'demo':
      default:
        return t('exposure.consentDemo');
    }
  }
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
      setConsentError(t('exposure.needConsent'));
      return;
    }

    if (source === 'screenshots' && files.length === 0) {
      setConsentError(t('exposure.needScreenshots'));
      fileRef.current?.click();
      return;
    }
    if (source === 'export' && files.length === 0) {
      setConsentError(t('exposure.needZip'));
      fileRef.current?.click();
      return;
    }
    if (source === 'url' && !postUrl.trim()) {
      setConsentError(t('exposure.needUrl'));
      return;
    }

    setConsentError(null);
    setBusy(true);
    setStatusLine(t('exposure.preparing'));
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
      setStatusLine(t('exposure.mappingClues'));
      const { jobId } = await analyzeExposure(id);
      const job = await pollJob(jobId);
      if (job.status === 'failed' || !job.result?.chain) {
        throw new Error(job.error || t('exposure.analyzeFailed'));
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
          ? t('exposure.demoFallback')
          : source === 'demo'
            ? t('exposure.selamReady')
            : t('exposure.chainMapped'),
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
            : t('exposure.couldNotReachApi');
      setStatusLine(t('exposure.localDemoBoard', { message: msg }));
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
          <p className="exposure__tagline">{t('exposure.tagline')}</p>
          <h1 id="exposure-heading">{t('exposure.heading')}</h1>
        </div>
        <span className="exposure__chip exposure__chip--privacy">
          <IconShield />
          {t('exposure.chipPrivacy')}
        </span>
      </header>

      <section className="exposure__panel" aria-labelledby="input-heading">
        <div className="exposure__panel-head">
          <div>
            <h2 id="input-heading">{t('exposure.chooseHeading')}</h2>
            <p>{t('exposure.chooseBody')}</p>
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
              {t('exposure.selectInfo')}
            </span>
            <span className="exposure__demo-badge">{t('exposure.demoMode')}</span>
          </div>
        </div>

        <div className="exposure__sources" role="list">
          {sourceOptions.map((opt) => (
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
                ? t('exposure.filesSelected', { count: files.length })
                : source === 'export'
                  ? t('exposure.chooseZip')
                  : t('exposure.chooseScreenshots')}
            </p>
          </div>
        )}

        {source === 'url' && (
          <label className="exposure__url-row">
            <span>{t('exposure.publicUrlLabel')}</span>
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
            {busy ? t('exposure.mapping') : t('exposure.mapChain')}
          </button>
        </div>
        {consentError ? <p className="exposure__hint">{consentError}</p> : null}
        {statusLine ? <p className="exposure__status">{statusLine}</p> : null}
      </section>

      {mapped && selected ? (
        <section className="exposure__stage" aria-label={t('exposure.resultsAria')}>
          <div className="exposure__graph-card">
            <div className="exposure__toolbar">
              <div
                className="exposure__filters"
                role="group"
                aria-label={t('exposure.filterAria')}
              >
                {filters.map((f) => (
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
                {t('exposure.resetView')}
              </button>
            </div>

            <div className="exposure__board">
              <div className="exposure__board-frame" aria-hidden />
              <div className="exposure__board-head">
                <h2>{t('exposure.boardHeading')}</h2>
                <span className="exposure__fictional">
                  {t('exposure.fictionalBoard')}
                </span>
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

            <div className="exposure__list" aria-label={t('exposure.listAria')}>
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
              <h2 id="insight-heading">{t('exposure.insightDetail')}</h2>
              <span
                className={`exposure__risk is-${selected.insight.riskLevel}`}
              >
                {selected.insight.risk}
              </span>
            </div>

            <div className="exposure__block">
              <span className="exposure__block-label">
                {t('exposure.inferredLabel')}
              </span>
              <p>{selected.insight.inferred}</p>
            </div>

            <div className="exposure__why">
              <span>{t('exposure.whyLabel')}</span>
              <p>{selected.insight.why}</p>
            </div>

            <div className="exposure__block exposure__block--fix">
              <span className="exposure__block-label">
                {t('exposure.fixLabel')}
              </span>
              <p>{selected.insight.fix}</p>
            </div>

            <div className="exposure__actions">
              <button
                type="button"
                className="exposure__btn"
                disabled={fixStatus === 'fixed'}
                onClick={() => markInference('fixed')}
              >
                {fixStatus === 'fixed'
                  ? t('exposure.markedDone')
                  : t('exposure.done')}
              </button>
              <button
                type="button"
                className="exposure__btn exposure__btn--ghost"
                disabled={fixStatus === 'dismissed'}
                onClick={() => markInference('dismissed')}
              >
                {fixStatus === 'dismissed'
                  ? t('exposure.dismissed')
                  : t('exposure.notRelevant')}
              </button>
            </div>
          </aside>
        </section>
      ) : (
        <p className="exposure__empty">{t('exposure.empty')}</p>
      )}

      <section aria-labelledby="mitigation-heading">
        <div className="exposure__steps-head">
          <h2 id="mitigation-heading">{t('exposure.stepsHeading')}</h2>
        </div>
        <div className="exposure__steps">
          {privacySteps.map((step) => (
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
