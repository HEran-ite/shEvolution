import { useEffect, useRef, useState } from 'react';
import type { EvidenceMetadata } from '@biruh-enat/shared';
import { getEvidenceBlob } from '../../lib/api';
import { clearBytes, decryptToBytes } from '../../lib/vault-crypto';
import { setVaultPassphrase } from '../../lib/vault-session';
import { PassphraseField } from './PassphraseField';
import { useVaultSession } from './useVaultSession';

type PreviewState = 'idle' | 'decrypting' | 'ready' | 'error';

type EvidenceLocalPreviewProps = {
  item: EvidenceMetadata;
};

function isAudio(mime: string) {
  return mime.startsWith('audio/');
}

function isVideo(mime: string) {
  return mime.startsWith('video/');
}

function isImage(mime: string) {
  return mime.startsWith('image/');
}

function isPdf(mime: string) {
  return mime === 'application/pdf' || mime.includes('pdf');
}

/** Browsers often need a clean MIME without codec params for media elements. */
function playbackMime(mime: string) {
  return mime.split(';')[0]?.trim() || 'application/octet-stream';
}

function actionLabel(mime: string) {
  if (isAudio(mime)) return 'Listen here';
  if (isVideo(mime)) return 'Play here';
  if (isImage(mime)) return 'View here';
  if (isPdf(mime)) return 'Open PDF here';
  return 'Unlock file';
}

function yieldToUi() {
  return new Promise<void>((resolve) => window.setTimeout(resolve, 40));
}

/**
 * FE-11 — decrypt for local listen/view only.
 * Ask passphrase when needed; remember it for this tab after success.
 */
export function EvidenceLocalPreview({ item }: EvidenceLocalPreviewProps) {
  const { passphrase: remembered } = useVaultSession();
  const [typedPassphrase, setTypedPassphrase] = useState('');
  const [consent, setConsent] = useState(false);
  const [state, setState] = useState<PreviewState>('idle');
  const [error, setError] = useState('');
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [statusLabel, setStatusLabel] = useState('');
  const bytesRef = useRef<Uint8Array | null>(null);
  const urlRef = useRef<string | null>(null);
  const pulseRef = useRef<number | null>(null);

  const effectivePassphrase = (remembered || typedPassphrase).trim();
  const busy = state === 'decrypting';

  function stopPulse() {
    if (pulseRef.current !== null) {
      window.clearInterval(pulseRef.current);
      pulseRef.current = null;
    }
  }

  /** Soft progress while PBKDF2 runs (WebCrypto can't report real %). */
  function startKeyPulse() {
    stopPulse();
    pulseRef.current = window.setInterval(() => {
      setProgress((current) => {
        if (current >= 88) return current;
        return Math.min(88, current + 1.5);
      });
    }, 180);
  }

  function cleanupPreview() {
    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current);
      urlRef.current = null;
    }
    if (bytesRef.current) {
      clearBytes(bytesRef.current);
      bytesRef.current = null;
    }
    setObjectUrl(null);
  }

  useEffect(() => {
    cleanupPreview();
    stopPulse();
    setState('idle');
    setError('');
    setConsent(false);
    setProgress(0);
    setStatusLabel('');
    return () => {
      cleanupPreview();
      stopPulse();
    };
    // Reset when switching items
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.id]);

  async function openPreview() {
    if (effectivePassphrase.length < 6) {
      setError('Enter the same passphrase you used when this file was encrypted.');
      setState('error');
      return;
    }
    if (!consent) {
      setError('Tick the box to confirm you want to decrypt this item on your device.');
      setState('error');
      return;
    }

    cleanupPreview();
    stopPulse();
    setError('');
    setState('decrypting');
    setProgress(8);
    setStatusLabel('Starting…');
    await yieldToUi();

    try {
      setProgress(18);
      setStatusLabel('Fetching encrypted file…');
      await yieldToUi();
      const blob = await getEvidenceBlob(item.id);
      // Memory demo → ciphertextB64; durable vault → ciphertextBlob from signed URL
      if ((!blob.ciphertextB64 && !blob.ciphertextBlob) || !blob.salt || !blob.iv) {
        throw new Error(
          'This item has no ciphertext to decrypt (it may have expired after an API restart, or Storage could not be reached).',
        );
      }

      setProgress(36);
      setStatusLabel('Preparing secure key (this is the slow step — hang tight)…');
      await yieldToUi();
      startKeyPulse();

      const plain = await decryptToBytes(blob, effectivePassphrase);
      stopPulse();
      bytesRef.current = plain.bytes;

      setProgress(92);
      setStatusLabel('Opening player…');
      await yieldToUi();

      const mime = playbackMime(item.mime || plain.mime || 'application/octet-stream');
      const copy = new Uint8Array(plain.bytes.byteLength);
      copy.set(plain.bytes);
      const mediaBlob = new Blob([copy], { type: mime });
      const url = URL.createObjectURL(mediaBlob);
      urlRef.current = url;
      setObjectUrl(url);
      setVaultPassphrase(effectivePassphrase);
      setTypedPassphrase('');
      setProgress(100);
      setStatusLabel('Ready');
      setState('ready');
    } catch (previewError) {
      stopPulse();
      cleanupPreview();
      setProgress(0);
      setStatusLabel('');
      setState('error');
      setError(
        previewError instanceof Error && previewError.message.trim()
          ? previewError.message
          : 'Could not decrypt this item. Check the passphrase and try again.',
      );
    }
  }

  function closePreview() {
    stopPulse();
    cleanupPreview();
    setState('idle');
    setError('');
    setProgress(0);
    setStatusLabel('');
  }

  return (
    <section className="evidence-preview" aria-labelledby="evidence-preview-title">
      <div className="evidence-subsection-heading">
        <h3 id="evidence-preview-title">Open this file</h3>
        <span>On this phone only</span>
      </div>

      <p className="evidence-preview__help">
        Unlock with your secret phrase to open it here. The unlocked file stays on this phone —
        nothing opened is uploaded again.
      </p>

      {state !== 'ready' && (
        <>
          {!remembered && (
            <PassphraseField
              label="Your vault passphrase"
              value={typedPassphrase}
              onChange={(value) => {
                setTypedPassphrase(value);
                if (error) setError('');
              }}
              placeholder="Same passphrase used when you saved this file"
              hint="We’ll remember it in this tab until you tap Forget passphrase."
              disabled={busy}
            />
          )}

          {remembered && !busy && (
            <p className="evidence-upload-status evidence-upload-status--progress" role="status">
              Using the passphrase remembered in this tab.
            </p>
          )}

          <label className="evidence-consent">
            <input
              type="checkbox"
              checked={consent}
              disabled={busy}
              onChange={(event) => {
                setConsent(event.target.checked);
                if (error) setError('');
              }}
            />
            <span>I want to decrypt “{item.fileName}” on this device so I can preview it.</span>
          </label>

          {busy && (
            <div
              className="evidence-progress"
              role="status"
              aria-live="polite"
              aria-busy="true"
            >
              <div className="evidence-progress__header">
                <strong>{statusLabel || 'Working…'}</strong>
                <span>{Math.round(progress)}%</span>
              </div>
              <div
                className="evidence-progress__track"
                aria-hidden
              >
                <div
                  className="evidence-progress__fill evidence-progress__fill--active"
                  style={{ width: `${Math.max(6, progress)}%` }}
                />
              </div>
              <ol className="evidence-progress__steps">
                <li className={progress >= 18 ? 'is-done' : 'is-current'}>Fetch file</li>
                <li
                  className={
                    progress >= 92 ? 'is-done' : progress >= 36 ? 'is-current' : ''
                  }
                >
                  Unlock with passphrase
                </li>
                <li className={progress >= 100 ? 'is-done' : progress >= 92 ? 'is-current' : ''}>
                  Open player
                </li>
              </ol>
              <p className="evidence-progress__note">
                Strong encryption is intentionally slow on phones — usually a few seconds, not stuck.
              </p>
            </div>
          )}

          <div className="evidence-button-row">
            <button
              className="evidence-button evidence-button--primary"
              type="button"
              disabled={busy || !consent || effectivePassphrase.length < 6}
              onClick={() => void openPreview()}
            >
              {busy ? 'Please wait…' : actionLabel(item.mime)}
            </button>
          </div>
        </>
      )}

      {error && (
        <p className="evidence-upload-status evidence-upload-status--error" role="alert">
          {error}
        </p>
      )}

      {state === 'ready' && objectUrl && (
        <div className="evidence-preview__player">
          <p className="evidence-upload-status evidence-upload-status--success" role="status">
            Unlocked on this device — nothing decrypted was sent to the server.
          </p>
          {isAudio(item.mime) ? (
            <audio controls autoPlay src={objectUrl} preload="auto">
              Your browser cannot play this audio.
            </audio>
          ) : isVideo(item.mime) ? (
            <video controls autoPlay src={objectUrl} preload="auto" playsInline>
              Your browser cannot play this video.
            </video>
          ) : isImage(item.mime) ? (
            <img src={objectUrl} alt={`Preview of ${item.fileName}`} />
          ) : isPdf(item.mime) ? (
            <div className="evidence-preview__pdf">
              <iframe
                className="evidence-preview__pdf-frame"
                title={`PDF preview of ${item.fileName}`}
                src={objectUrl}
              />
              <a
                className="evidence-button evidence-button--primary"
                href={objectUrl}
                download={item.fileName || 'evidence.pdf'}
              >
                Download unlocked PDF
              </a>
            </div>
          ) : (
            <div className="evidence-preview__fallback">
              <p>
                File unlocked. This type has no in-app player — download it to open on your phone.
              </p>
              <a
                className="evidence-button evidence-button--primary"
                href={objectUrl}
                download={item.fileName || 'evidence.bin'}
              >
                Download unlocked file
              </a>
            </div>
          )}
          <div className="evidence-button-row">
            <button
              className="evidence-button evidence-button--quiet"
              type="button"
              onClick={closePreview}
            >
              Close & clear from this screen
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
