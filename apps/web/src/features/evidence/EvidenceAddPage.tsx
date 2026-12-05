import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { EvidenceRoutes, type EvidenceUploadResponse } from '@biruh-enat/shared';
import { uploadEvidence } from '../../lib/api';
import {
  encryptFile,
  MAX_AUDIO_VIDEO_BYTES,
  MAX_IMAGE_BYTES,
} from '../../lib/vault-crypto';
import { setVaultPassphrase } from '../../lib/vault-session';
import { EvidenceBackLink } from './EvidenceBackLink';
import { PassphraseField } from './PassphraseField';
import { useVaultSession } from './useVaultSession';

type UploadStatus = 'idle' | 'encrypting' | 'uploading' | 'success' | 'error';

function formatBytes(value: number) {
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / (1024 * 1024)).toFixed(1)} MB`;
}

function isImage(file: File) {
  return file.type.startsWith('image/') || /\.(png|jpe?g|gif|webp|bmp|heic|heif)$/i.test(file.name);
}

function isAudioOrVideo(file: File) {
  return file.type.startsWith('audio/') || file.type.startsWith('video/');
}

function validateFile(file: File) {
  if (isImage(file) && file.size > MAX_IMAGE_BYTES) {
    return `${file.name} is over the 10 MB image limit.`;
  }
  if (isAudioOrVideo(file) && file.size > MAX_AUDIO_VIDEO_BYTES) {
    return `${file.name} is over the 100 MB audio/video limit.`;
  }
  if (!isImage(file) && !isAudioOrVideo(file) && file.size > MAX_AUDIO_VIDEO_BYTES) {
    return `${file.name} is over the 100 MB file limit.`;
  }
  return undefined;
}

function formatUploadError(error: unknown) {
  return error instanceof Error ? error.message : 'Upload failed. Nothing was saved.';
}

export function EvidenceAddPage() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { passphrase: remembered } = useVaultSession();
  const [typedPassphrase, setTypedPassphrase] = useState('');
  const [consent, setConsent] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [status, setStatus] = useState<UploadStatus>('idle');
  const [statusMessage, setStatusMessage] = useState('');
  const [error, setError] = useState('');
  const [results, setResults] = useState<EvidenceUploadResponse[]>([]);

  const passphrase = (remembered || typedPassphrase).trim();
  const isBusy = status === 'encrypting' || status === 'uploading';
  const canUpload = consent && files.length > 0 && passphrase.length >= 6 && !isBusy;

  function chooseFiles() {
    fileInputRef.current?.click();
  }

  function handleFiles(fileList: FileList | null) {
    if (!fileList) return;

    const selected = Array.from(fileList);
    const invalid = selected.map(validateFile).filter(Boolean) as string[];
    const valid = selected.filter((file) => !validateFile(file));

    setFiles(valid);
    setResults([]);
    setStatus(invalid.length ? 'error' : 'idle');
    setStatusMessage('');
    setError(invalid.join(' '));
  }

  function removeFile(index: number) {
    setFiles((current) => current.filter((_, currentIndex) => currentIndex !== index));
    setResults([]);
    setStatus('idle');
    setStatusMessage('');
    setError('');
  }

  async function uploadSelectedFiles() {
    if (!consent) {
      setError('Consent is required before anything can be uploaded.');
      setStatus('error');
      return;
    }
    if (!files.length) {
      setError('Choose at least one file first.');
      setStatus('error');
      return;
    }
    if (passphrase.length < 6) {
      setError('Enter a vault passphrase (at least 6 characters). Use the same one every time.');
      setStatus('error');
      return;
    }

    const memoryOnlyPassphrase = passphrase;
    const uploaded: EvidenceUploadResponse[] = [];
    setError('');
    setStatusMessage('');
    setResults([]);

    try {
      for (let index = 0; index < files.length; index += 1) {
        const file = files[index]!;
        setStatus('encrypting');
        setStatusMessage(`Encrypting ${index + 1} of ${files.length}: ${file.name}`);
        const encrypted = await encryptFile(file, memoryOnlyPassphrase);

        const formData = new FormData();
        formData.append('consent', 'true');
        formData.append('sha256', encrypted.sha256);
        formData.append('mime', encrypted.mime);
        formData.append('sizeBytes', String(encrypted.sizeBytes));
        formData.append('salt', encrypted.saltB64);
        formData.append('iv', encrypted.ivB64);
        formData.append('fileName', encrypted.fileName);
        formData.append('source', 'upload');
        formData.append('deviceTime', new Date(file.lastModified).toISOString());
        formData.append(
          'ciphertext',
          encrypted.ciphertextBlob,
          `${encrypted.fileName}.enc`,
        );

        setStatus('uploading');
        setStatusMessage(`Uploading ciphertext ${index + 1} of ${files.length}…`);
        const response = await uploadEvidence(formData);
        uploaded.push(response);
        setResults([...uploaded]);
      }

      setVaultPassphrase(memoryOnlyPassphrase);
      setTypedPassphrase('');
      setStatus('success');
      setStatusMessage(
        `${uploaded.length} item${uploaded.length === 1 ? '' : 's'} encrypted and uploaded. Remember this passphrase to listen later.`,
      );
      setFiles([]);
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (uploadError) {
      setStatus('error');
      setError(formatUploadError(uploadError));
      setStatusMessage(uploaded.length ? `${uploaded.length} item(s) uploaded before the error.` : '');
    }
  }

  return (
    <section className="evidence-stack" aria-labelledby="evidence-add-title">
      <div className="evidence-section-heading">
        <div>
          <div className="evidence-back-row">
            <EvidenceBackLink to={EvidenceRoutes.root} label="Back to vault" />
          </div>
          <h2 id="evidence-add-title">Save a file</h2>
          <p className="evidence-section-heading__supporting">
            Pick files → lock with your secret phrase → only the locked copy is uploaded.
          </p>
        </div>
      </div>

      <div className="evidence-panel">
        <div className="evidence-detail-privacy">
          <strong>Use one secret phrase for everything.</strong>
          <span>
            Write it down offline. Same phrase for Sync recordings. We cannot reset it if you lose it.
          </span>
        </div>

        {!remembered ? (
          <PassphraseField
            label="Your secret phrase"
            value={typedPassphrase}
            onChange={setTypedPassphrase}
            placeholder="At least 6 characters — same every time"
            hint="Eye icon = peek at what you typed. Never share this phrase."
            disabled={isBusy}
          />
        ) : (
          <p className="evidence-upload-status evidence-upload-status--progress" role="status">
            Using the phrase already remembered in this tab.
          </p>
        )}

        <label className="evidence-consent">
          <input
            type="checkbox"
            checked={consent}
            onChange={(event) => setConsent(event.target.checked)}
          />
          <span>I choose these items and consent to encrypt and upload them.</span>
        </label>

        <div className="evidence-dropzone" aria-live="polite">
          <span className="evidence-dropzone__icon" aria-hidden>
            ↑
          </span>
          <strong>Choose files for this vault action</strong>
          <span>
            Images up to 10 MB. Audio and video up to 100 MB. Plaintext stays on your device.
          </span>
          <input
            ref={fileInputRef}
            className="evidence-file-input"
            type="file"
            accept="image/*,audio/*,video/*,application/pdf,text/plain"
            multiple
            onChange={(event) => handleFiles(event.target.files)}
            aria-hidden="true"
            tabIndex={-1}
          />
          <button className="evidence-button evidence-button--quiet" type="button" onClick={chooseFiles} disabled={isBusy}>
            {files.length ? 'Choose different files' : 'Choose files'}
          </button>
        </div>

        {files.length > 0 && (
          <section aria-labelledby="selected-files-title">
            <div className="evidence-subsection-heading">
              <h3 id="selected-files-title">Selected files</h3>
              <span>{files.length} item(s)</span>
            </div>
            <ul className="evidence-file-list">
              {files.map((file, index) => (
                <li className="evidence-file-row" key={`${file.name}-${file.lastModified}-${index}`}>
                  <span>
                    <strong>{file.name}</strong>
                    <small>{file.type || 'Unknown type'} · {formatBytes(file.size)}</small>
                  </span>
                  <button
                    className="evidence-file-row__remove"
                    type="button"
                    onClick={() => removeFile(index)}
                    disabled={isBusy}
                    aria-label={`Remove ${file.name}`}
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="evidence-upload-actions">
          <button
            className="evidence-button evidence-button--primary"
            type="button"
            onClick={() => void uploadSelectedFiles()}
            disabled={!canUpload}
          >
            {isBusy ? 'Working…' : 'Encrypt & upload'}
          </button>
          <span className="evidence-upload-hint">
            {consent ? 'Ready when files are selected.' : 'Consent is required before upload.'}
          </span>
        </div>

        {statusMessage && (
          <p className={`evidence-upload-status evidence-upload-status--${status === 'success' ? 'success' : 'progress'}`} role="status" aria-live="polite">
            {statusMessage}
          </p>
        )}
        {error && (
          <p className="evidence-upload-status evidence-upload-status--error" role="alert">
            {error}
          </p>
        )}

        {results.length > 0 && (
          <section className="evidence-upload-results" aria-labelledby="upload-results-title">
            <div className="evidence-subsection-heading">
              <h3 id="upload-results-title">Upload receipt</h3>
              <span>{results.length} item(s)</span>
            </div>
            <p>Only ciphertext was uploaded. Keep this metadata receipt for your records.</p>
            <ul className="evidence-result-list">
              {results.map((result) => (
                <li className="evidence-result-row" key={result.id}>
                  <strong>{result.id}</strong>
                  <span>SHA-256 <code>{result.sha256}</code></span>
                  <span>Chain hash <code>{result.chainHash}</code></span>
                  <span>Received {new Date(result.receivedAt).toLocaleString()}</span>
                </li>
              ))}
            </ul>
            <div className="evidence-button-row">
              <Link className="evidence-button evidence-button--primary" to={EvidenceRoutes.root}>
                View vault
              </Link>
              <Link className="evidence-button evidence-button--quiet" to={EvidenceRoutes.pack}>
                Create pack
              </Link>
            </div>
          </section>
        )}
      </div>
    </section>
  );
}
