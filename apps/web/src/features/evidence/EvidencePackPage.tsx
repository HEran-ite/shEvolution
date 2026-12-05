import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  EvidenceRoutes,
  type CustodyEntry,
  type EvidenceMetadata,
} from '@biruh-enat/shared';
import {
  getEvidenceBlob,
  listCustody,
  markEvidenceExported,
  postEvidenceSummary,
  type EvidencePackSummary,
} from '../../lib/api';
import {
  clearBytes,
  decryptToBytes,
} from '../../lib/vault-crypto';
import {
  buildEvidencePdf,
  type PdfItem,
  type PdfSummary,
} from '../../lib/vault-pdf';
import { setVaultPassphrase } from '../../lib/vault-session';
import { EvidenceBackLink } from './EvidenceBackLink';
import { EvidencePdfViewer } from './EvidencePdfViewer';
import {
  EVIDENCE_SOURCE_LABELS,
  evidenceRepository,
} from './evidenceRepository';
import { PassphraseField } from './PassphraseField';
import { useVaultSession } from './useVaultSession';

type PackStep = 'select' | 'summary' | 'generating' | 'ready' | 'error';

type DecryptedPackItem = PdfItem & {
  id: string;
  bytes: Uint8Array;
  sizeBytes?: number;
  chainHash?: string;
};

type PackSummary = PdfSummary & { approvedNotes?: string };

function formatError(error: unknown) {
  if (error instanceof Error && error.message.trim()) return error.message;
  if (typeof DOMException !== 'undefined' && error instanceof DOMException) {
    return 'Wrong vault passphrase, or this ciphertext cannot be decrypted.';
  }
  return 'Evidence pack preparation failed.';
}

function toPdfSummary(
  response: EvidencePackSummary,
  approvedNotes: string,
): PackSummary {
  return {
    document_title: response.document_title,
    purpose: response.purpose,
    methodology: response.methodology,
    factual_narrative: response.factual_narrative || response.incident_summary,
    incident_summary:
      response.incident_summary ||
      response.factual_narrative ||
      '(no summary returned)',
    chronology: response.chronology,
    conduct_labels: response.conduct_labels,
    exhibit_schedule: response.exhibit_schedule,
    integrity_statement: response.integrity_statement,
    authentication_notes: response.authentication_notes,
    applicable_provisions: response.applicable_provisions,
    limitations: response.limitations,
    disclaimer: response.disclaimer,
    approvedNotes,
  };
}

function formatDate(value?: string) {
  if (!value) return 'Not recorded';
  return new Date(value).toLocaleString();
}

export function EvidencePackPage() {
  const { passphrase: remembered } = useVaultSession();
  const [typedPassphrase, setTypedPassphrase] = useState('');
  const [items, setItems] = useState<EvidenceMetadata[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [custody, setCustody] = useState<CustodyEntry[]>([]);
  const [notes, setNotes] = useState('');
  const [summary, setSummary] = useState<PackSummary>();
  const [decryptConsent, setDecryptConsent] = useState(false);
  const [summaryApproved, setSummaryApproved] = useState(false);
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [step, setStep] = useState<PackStep>('select');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressLabel, setProgressLabel] = useState('');
  const [elapsedSec, setElapsedSec] = useState(0);
  const decryptedRef = useRef<DecryptedPackItem[]>([]);
  const pdfBytesRef = useRef<Uint8Array | null>(null);
  const pulseRef = useRef<number | null>(null);
  const elapsedRef = useRef<number | null>(null);
  const pulseCeilingRef = useRef(88);
  const passphrase = (remembered || typedPassphrase).trim();

  function yieldToUi() {
    return new Promise<void>((resolve) => window.setTimeout(resolve, 40));
  }

  function stopElapsed() {
    if (elapsedRef.current !== null) {
      window.clearInterval(elapsedRef.current);
      elapsedRef.current = null;
    }
  }

  function startElapsed() {
    stopElapsed();
    setElapsedSec(0);
    const started = Date.now();
    elapsedRef.current = window.setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - started) / 1000));
    }, 250);
  }

  function stopPulse() {
    if (pulseRef.current !== null) {
      window.clearInterval(pulseRef.current);
      pulseRef.current = null;
    }
  }

  /** Soft climb while PBKDF2/decrypt runs in the worker (no real %). */
  function startPulse(from: number, ceiling: number) {
    stopPulse();
    pulseCeilingRef.current = ceiling;
    setProgress(from);
    pulseRef.current = window.setInterval(() => {
      setProgress((current) => {
        const cap = pulseCeilingRef.current;
        if (current >= cap) return current;
        // Faster tick so the bar visibly moves during multi-second unlocks.
        return Math.min(cap, current + 1.2);
      });
    }, 120);
  }

  function resetProgress() {
    stopPulse();
    stopElapsed();
    setProgress(0);
    setProgressLabel('');
    setElapsedSec(0);
  }

  const selectedItems = useMemo(
    () => items.filter((item) => selectedIds.includes(item.id)),
    [items, selectedIds],
  );

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    void Promise.all([
      evidenceRepository.list(),
      listCustody().catch(() => ({ entries: [] as CustodyEntry[] })),
    ])
      .then(([listResult, custodyResponse]) => {
        if (!active) return;
        const nextItems = listResult.items;
        setItems(nextItems);
        setSelectedIds(nextItems.map((item) => item.id));
        setCustody(
          (custodyResponse.entries || []).map((entry) => ({
            id: entry.id || `custody_${entry.evidenceId}_${entry.ts}`,
            userId: entry.userId || 'demo-user',
            evidenceId: entry.evidenceId,
            action: entry.action as CustodyEntry['action'],
            actor: entry.actor || 'user',
            ts: entry.ts,
            prevHash: entry.prevHash,
            entryHash: entry.entryHash,
          })),
        );
      })
      .catch((loadError: unknown) => {
        if (!active) return;
        setError(formatError(loadError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      stopPulse();
      stopElapsed();
      clearDecryptedRef();
      clearPdfRef();
    };
  }, []);

  function clearDecryptedRef() {
    for (const item of decryptedRef.current) clearBytes(item.bytes);
    decryptedRef.current = [];
  }

  function clearPdfRef() {
    if (pdfBytesRef.current) clearBytes(pdfBytesRef.current);
    pdfBytesRef.current = null;
  }

  function resetPack() {
    clearDecryptedRef();
    clearPdfRef();
    setPdfBytes(null);
    setSummary(undefined);
    setDecryptConsent(false);
    setSummaryApproved(false);
    setBusy(false);
    setError('');
    setStatusMessage('');
    resetProgress();
    setStep('select');
  }

  function toggleItem(id: string) {
    setSelectedIds((current) =>
      current.includes(id)
        ? current.filter((itemId) => itemId !== id)
        : [...current, id],
    );
    setSummary(undefined);
    setSummaryApproved(false);
    setError('');
  }

  async function prepareSummary() {
    if (!selectedItems.length) {
      setError('Select at least one evidence item.');
      return;
    }
    if (passphrase.length < 6) {
      setError('Enter the same vault passphrase you used when these files were saved.');
      return;
    }
    if (!decryptConsent) {
      setError('Tick the box to confirm you want to decrypt the selected items on this device.');
      return;
    }

    const memoryOnlyPassphrase = passphrase;
    const total = selectedItems.length;
    clearDecryptedRef();
    setBusy(true);
    setError('');
    setProgress(4);
    setProgressLabel('Starting pack preparation…');
    setStatusMessage('');
    startElapsed();
    await yieldToUi();

    try {
      const decrypted: DecryptedPackItem[] = [];
      decryptedRef.current = decrypted;
      for (let index = 0; index < selectedItems.length; index += 1) {
        const item = selectedItems[index]!;
        const itemStart = 8 + (index / total) * 72;
        const itemEnd = 8 + ((index + 1) / total) * 72;
        const pulseCap = itemStart + (itemEnd - itemStart) * 0.92;

        setProgressLabel(`Fetching ${index + 1} of ${total}: ${item.fileName}…`);
        setProgress(itemStart);
        await yieldToUi();

        const blob = await getEvidenceBlob(item.id);

        setProgressLabel(
          `Unlocking key ${index + 1} of ${total}: ${item.fileName} (slow — still working)…`,
        );
        startPulse(itemStart + (itemEnd - itemStart) * 0.15, pulseCap);
        await yieldToUi();

        const plain = await decryptToBytes(blob, memoryOnlyPassphrase, (stage) => {
          if (stage === 'key') {
            setProgressLabel(
              `Unlocking key ${index + 1} of ${total}: ${item.fileName} (slow — still working)…`,
            );
          } else if (stage === 'decrypt') {
            setProgressLabel(
              `Decrypting bytes ${index + 1} of ${total}: ${item.fileName}…`,
            );
          } else if (stage === 'hash') {
            setProgressLabel(`Verifying ${index + 1} of ${total}: ${item.fileName}…`);
          }
        });
        stopPulse();
        decrypted.push({
          id: item.id,
          fileName: item.fileName,
          mime: item.mime,
          sha256: item.sha256,
          deviceTime: item.deviceTime,
          receivedAt: item.receivedAt,
          bytes: plain.bytes,
        });
        setProgress(itemEnd);
        await yieldToUi();
      }

      stopPulse();
      setProgress(84);
      setProgressLabel('Requesting metadata-only AI summary…');
      startPulse(84, 96);
      await yieldToUi();
      const response = await postEvidenceSummary({
        itemIds: selectedItems.map((item) => item.id),
        userNotes: notes.trim(),
        metadata: selectedItems.map((item) => ({
          id: item.id,
          fileName: item.fileName,
          mime: item.mime,
          sha256: item.sha256,
          chainHash: item.chainHash,
          deviceTime: item.deviceTime,
          receivedAt: item.receivedAt,
          sizeBytes: item.sizeBytes,
          source: item.source,
        })),
      });

      stopPulse();
      setVaultPassphrase(memoryOnlyPassphrase);
      setTypedPassphrase('');
      setSummary(toPdfSummary(response, notes.trim()));
      setSummaryApproved(false);
      setProgress(100);
      setProgressLabel('Summary ready — review next');
      setStatusMessage('Review the metadata-only summary before generating the PDF.');
      setStep('summary');
      resetProgress();
    } catch (prepareError) {
      stopPulse();
      clearDecryptedRef();
      const message = formatError(prepareError);
      setError(
        /passphrase|decrypt/i.test(message)
          ? 'Wrong passphrase for these items, or they were saved with a different one. Try again, or delete and re-upload with one passphrase.'
          : message,
      );
      setStatusMessage('');
      resetProgress();
      setStep(/passphrase|decrypt/i.test(message) ? 'select' : 'error');
    } finally {
      stopPulse();
      setBusy(false);
    }
  }

  async function generatePdf() {
    if (!summary || !summaryApproved || !decryptedRef.current.length) {
      setError('Approve the summary before generating the evidence pack.');
      setStep('error');
      return;
    }

    setBusy(true);
    setStep('generating');
    setError('');
    setProgress(12);
    setProgressLabel('Building PDF on this device…');
    setStatusMessage('');
    startElapsed();
    startPulse(12, 42);
    await yieldToUi();

    try {
      stopPulse();
      setProgress(45);
      setProgressLabel('Writing exhibits and custody into the PDF…');
      startPulse(45, 84);
      await yieldToUi();
      const generated = await buildEvidencePdf({
        summary,
        items: decryptedRef.current,
        custody: custody.filter((entry) => selectedIds.includes(entry.evidenceId)),
      });
      stopPulse();
      clearPdfRef();
      pdfBytesRef.current = generated;
      setPdfBytes(generated);

      setProgress(88);
      setProgressLabel('Recording custody export…');
      try {
        await markEvidenceExported(selectedIds);
      } catch {
        // PDF still usable if custody export mark fails (in-memory demo).
      }

      setProgress(100);
      setProgressLabel('PDF ready');
      setStatusMessage('PDF ready. Preview and download stay in this browser.');
      setStep('ready');
      resetProgress();
    } catch (generateError) {
      stopPulse();
      setStep('error');
      setError(formatError(generateError));
      setStatusMessage('');
      resetProgress();
    } finally {
      stopPulse();
      clearDecryptedRef();
      setBusy(false);
    }
  }

  function downloadPdf() {
    if (!pdfBytes) return;
    const pdfCopy = new Uint8Array(pdfBytes.byteLength);
    pdfCopy.set(pdfBytes);
    const url = URL.createObjectURL(new Blob([pdfCopy.buffer], { type: 'application/pdf' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `daily-notes-evidence-pack-${Date.now()}.pdf`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  return (
    <section className="evidence-stack" aria-labelledby="evidence-pack-title">
      <div className="evidence-section-heading">
        <div>
          <div className="evidence-back-row">
            <EvidenceBackLink to={EvidenceRoutes.root} label="Back to vault" />
          </div>
          <p className="evidence-page__eyebrow">FE-12 · synthetic demo metadata</p>
          <h2 id="evidence-pack-title">Make a pack</h2>
          <p className="evidence-section-heading__supporting">
            Choose files → unlock on this phone → get a PDF. The AI only sees names and notes you type.
          </p>
        </div>
      </div>

      <div className="evidence-panel">
        <div className="evidence-detail-privacy">
          <strong>Pack decrypts on your device.</strong>
          <span>
            Enter the passphrase you used when saving the files. AI only sees metadata and your notes —
            never the recording or photo bytes.
          </span>
        </div>

        {loading ? (
          <div className="evidence-state" role="status" aria-live="polite">
            <span className="evidence-state__mark" aria-hidden>…</span>
            <div>
              <h3>Loading evidence metadata…</h3>
              <p>Reading selectable items and custody metadata.</p>
            </div>
          </div>
        ) : error && items.length === 0 ? (
          <div className="evidence-state evidence-state--error" role="alert">
            <span className="evidence-state__mark" aria-hidden>!</span>
            <div>
              <h3>Evidence pack unavailable</h3>
              <p>{error}</p>
              <button className="evidence-button evidence-button--quiet" type="button" onClick={resetPack}>
                Start again
              </button>
            </div>
          </div>
        ) : (
          <>
            <ol className="evidence-steps" aria-label="Evidence pack steps">
              <li className={step === 'select' ? 'is-current' : ''}>
                <strong>1. Select items</strong>
                <span>Choose each encrypted item to include.</span>
              </li>
              <li className={step === 'summary' ? 'is-current' : ''}>
                <strong>2. Approve summary</strong>
                <span>AI sees metadata and your approved notes only.</span>
              </li>
              <li className={step === 'generating' || step === 'ready' ? 'is-current' : ''}>
                <strong>3. Generate locally</strong>
                <span>Build, preview, and download the PDF in this browser.</span>
              </li>
            </ol>

            {step === 'select' && (
              <>
                <section aria-labelledby="pack-items-title">
                  <div className="evidence-subsection-heading">
                    <h3 id="pack-items-title">Select specific evidence</h3>
                    <span>{selectedItems.length} of {items.length} selected</span>
                  </div>
                  {items.length === 0 ? (
                    <div className="evidence-state">
                      <span className="evidence-state__mark" aria-hidden>—</span>
                      <div>
                        <h3>No evidence items available</h3>
                        <p>Add an encrypted item before creating a pack.</p>
                        <Link className="evidence-button evidence-button--primary" to={EvidenceRoutes.add}>
                          Add Evidence
                        </Link>
                      </div>
                    </div>
                  ) : (
                    <div className="evidence-select-list">
                      {items.map((item) => (
                        <label className="evidence-select-row" key={item.id}>
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(item.id)}
                            onChange={() => toggleItem(item.id)}
                          />
                          <span>
                            <strong>{item.fileName}</strong>
                            <small>
                              {item.mime} · {EVIDENCE_SOURCE_LABELS[item.source]} · Received {formatDate(item.receivedAt)} · SHA-256 {item.sha256.slice(0, 16)}…
                            </small>
                          </span>
                        </label>
                      ))}
                    </div>
                  )}
                </section>

                {items.length > 0 && (
                  <>
                    <label className="evidence-pack-notes">
                      <span>User-approved notes for the summary</span>
                      <textarea
                        value={notes}
                        onChange={(event) => setNotes(event.target.value)}
                        placeholder="Optional context for the AI summary. Do not include anything you do not approve."
                        rows={4}
                      />
                      <small>Only these notes and selected metadata are sent for the summary request. Evidence bytes are not.</small>
                    </label>

                    {!remembered ? (
                      <PassphraseField
                        label="Vault passphrase"
                        value={typedPassphrase}
                        onChange={(value) => {
                          setTypedPassphrase(value);
                          if (error) setError('');
                        }}
                        placeholder="Same passphrase used when saving these files"
                        disabled={busy}
                      />
                    ) : (
                      <p className="evidence-upload-status evidence-upload-status--progress" role="status">
                        Using the passphrase remembered in this tab.
                      </p>
                    )}

                    {error && (
                      <p className="evidence-upload-status evidence-upload-status--error" role="alert">
                        {error}
                      </p>
                    )}

                    <label className="evidence-consent">
                      <input
                        type="checkbox"
                        checked={decryptConsent}
                        onChange={(event) => setDecryptConsent(event.target.checked)}
                        disabled={busy}
                      />
                      <span>I approve decrypting these selected items on this device to prepare the pack.</span>
                    </label>

                    {busy && step === 'select' && (
                      <div
                        className="evidence-progress"
                        role="status"
                        aria-live="polite"
                        aria-busy="true"
                      >
                        <div className="evidence-progress__header">
                          <strong>{progressLabel || 'Working…'}</strong>
                          <span>
                            {Math.round(progress)}% · {elapsedSec}s
                          </span>
                        </div>
                        <div className="evidence-progress__track" aria-hidden>
                          <div
                            className="evidence-progress__fill evidence-progress__fill--active"
                            style={{ width: `${Math.max(6, progress)}%` }}
                          />
                        </div>
                        <ol className="evidence-progress__steps">
                          <li
                            className={
                              progress >= 84
                                ? 'is-done'
                                : progress > 4
                                  ? 'is-current'
                                  : ''
                            }
                          >
                            Decrypt selected items
                          </li>
                          <li
                            className={
                              progress >= 100
                                ? 'is-done'
                                : progress >= 84
                                  ? 'is-current'
                                  : ''
                            }
                          >
                            Request metadata summary
                          </li>
                          <li className={progress >= 100 ? 'is-done' : ''}>
                            Ready to review
                          </li>
                        </ol>
                        <p className="evidence-progress__note">
                          Each file unlocks with a strong key (intentionally slow). The bar keeps
                          moving while that runs — it is not stuck.
                        </p>
                      </div>
                    )}

                    <div className="evidence-upload-actions">
                      <button
                        className="evidence-button evidence-button--primary"
                        type="button"
                        onClick={() => void prepareSummary()}
                        disabled={
                          busy ||
                          !selectedItems.length ||
                          !decryptConsent ||
                          passphrase.length < 6
                        }
                      >
                        {busy ? 'Please wait…' : 'Prepare summary'}
                      </button>
                      <span className="evidence-upload-hint">Nothing is sent until the summary request, and that request contains metadata only.</span>
                    </div>
                  </>
                )}
              </>
            )}

            {step === 'summary' && summary && (
              <section className="evidence-summary-review" aria-labelledby="summary-review-title">
                <div className="evidence-subsection-heading">
                  <h3 id="summary-review-title">Review AI summary</h3>
                  <span>{selectedItems.length} selected item(s)</span>
                </div>
                <div className="evidence-summary-review__body">
                  <strong>{summary.incident_summary}</strong>
                  {summary.applicable_provisions && summary.applicable_provisions.length > 0 && (
                    <ul>
                      {summary.applicable_provisions.map((provision, index) => (
                        <li key={`${provision.instrument}-${provision.article}-${index}`}>
                          {provision.instrument} · Article {provision.article}
                        </li>
                      ))}
                    </ul>
                  )}
                  {summary.approvedNotes && (
                    <p><strong>Your approved notes:</strong> {summary.approvedNotes}</p>
                  )}
                </div>
                <label className="evidence-consent">
                  <input
                    type="checkbox"
                    checked={summaryApproved}
                    onChange={(event) => setSummaryApproved(event.target.checked)}
                    disabled={busy}
                  />
                  <span>I approve this summary and the selected metadata for inclusion in the PDF.</span>
                </label>
                <div className="evidence-button-row">
                  <button
                    className="evidence-button evidence-button--primary"
                    type="button"
                    onClick={() => void generatePdf()}
                    disabled={busy || !summaryApproved}
                  >
                    {busy ? 'Please wait…' : 'Approve & generate PDF'}
                  </button>
                  <button className="evidence-button evidence-button--quiet" type="button" onClick={resetPack} disabled={busy}>
                    Start over
                  </button>
                </div>
              </section>
            )}

            {step === 'generating' && (
              <div
                className="evidence-progress"
                role="status"
                aria-live="polite"
                aria-busy="true"
              >
                <div className="evidence-progress__header">
                  <strong>{progressLabel || 'Generating PDF…'}</strong>
                  <span>
                    {Math.round(progress)}% · {elapsedSec}s
                  </span>
                </div>
                <div className="evidence-progress__track" aria-hidden>
                  <div
                    className="evidence-progress__fill evidence-progress__fill--active"
                    style={{ width: `${Math.max(6, progress)}%` }}
                  />
                </div>
                <ol className="evidence-progress__steps">
                  <li className={progress >= 88 ? 'is-done' : 'is-current'}>
                    Build PDF pages
                  </li>
                  <li
                    className={
                      progress >= 100 ? 'is-done' : progress >= 88 ? 'is-current' : ''
                    }
                  >
                    Record custody export
                  </li>
                  <li className={progress >= 100 ? 'is-done' : ''}>Ready to download</li>
                </ol>
                <p className="evidence-progress__note">
                  PDF generation stays on this device. The bar keeps moving while it builds.
                </p>
              </div>
            )}

            {step === 'ready' && pdfBytes && (
              <>
                <p className="evidence-upload-status evidence-upload-status--success" role="status">
                  {statusMessage}
                </p>
                <div className="evidence-button-row">
                  <button className="evidence-button evidence-button--primary" type="button" onClick={downloadPdf}>
                    Download PDF
                  </button>
                  <button className="evidence-button evidence-button--quiet" type="button" onClick={resetPack}>
                    Create another pack
                  </button>
                </div>
                <EvidencePdfViewer data={pdfBytes} />
              </>
            )}

            {step === 'error' && (
              <div className="evidence-state evidence-state--error" role="alert">
                <span className="evidence-state__mark" aria-hidden>!</span>
                <div>
                  <h3>Pack could not be completed</h3>
                  <p>{error}</p>
                  <button className="evidence-button evidence-button--quiet" type="button" onClick={resetPack}>
                    Start again
                  </button>
                </div>
              </div>
            )}

            {statusMessage &&
              !busy &&
              step !== 'ready' &&
              step !== 'generating' &&
              step !== 'error' && (
              <p className="evidence-upload-status evidence-upload-status--progress" role="status" aria-live="polite">
                {statusMessage}
              </p>
            )}
          </>
        )}
      </div>

      <div className="evidence-note">
        <strong>Privacy and legal caveat</strong>
        <span>
          Consent first. She chooses every item. Ciphertext in the vault. Decryption and PDF generation happen locally. Court admissibility is not guaranteed; this is legal information, not legal advice.
        </span>
      </div>
    </section>
  );
}
