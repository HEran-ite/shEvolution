import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { WebRoutes } from '@biruh-enat/shared';
import {
  MAX_SAFE_WORD_LENGTH,
  MIN_SAFE_WORD_LENGTH,
  clearSafeWord,
  getSafeWordUpdatedAt,
  hasSafeWordGate,
  lockSafeWordGate,
  saveSafeWord,
} from '../../lib/safe-word-gate';
import styles from './SafeWordSettingsSection.module.css';

export function SafeWordSettingsSection() {
  const navigate = useNavigate();

  const [configured, setConfigured] = useState(hasSafeWordGate);
  const [updatedAt, setUpdatedAt] = useState<string | null>(getSafeWordUpdatedAt);

  const [safeWord, setSafeWord] = useState('');
  const [confirmWord, setConfirmWord] = useState('');
  const [showInputs, setShowInputs] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setMessage('');

    const trimmed = safeWord.trim();
    const trimmedConfirm = confirmWord.trim();

    if (trimmed.length < MIN_SAFE_WORD_LENGTH) {
      setError(`Safe word must be at least ${MIN_SAFE_WORD_LENGTH} characters.`);
      return;
    }

    if (trimmed.length > MAX_SAFE_WORD_LENGTH) {
      setError(`Safe word must be ${MAX_SAFE_WORD_LENGTH} characters or fewer.`);
      return;
    }

    if (trimmed.toLowerCase() !== trimmedConfirm.toLowerCase()) {
      setError('The safe word entries do not match.');
      return;
    }

    try {
      setIsSaving(true);
      const ts = await saveSafeWord(trimmed);
      setConfigured(true);
      setUpdatedAt(ts);
      setSafeWord('');
      setConfirmWord('');
      setShowInputs(false);
      setMessage(
        'Safe word saved on this device. Writing this word in Daily Notes (Search or New Note) unlocks the home page.',
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not save safe word.',
      );
    } finally {
      setIsSaving(false);
    }
  }

  function handleRemove() {
    clearSafeWord();
    setConfigured(false);
    setUpdatedAt(null);
    setSafeWord('');
    setConfirmWord('');
    setError('');
    setMessage('Safe word removed. The Daily Notes gate is now off.');
  }

  function handleLockAndTest() {
    lockSafeWordGate();
    navigate(WebRoutes.notes, { replace: true });
  }

  return (
    <section className={styles.section} aria-label="Safe Word Notes Gate">
      <div className={styles.heading}>
        <span className={styles.icon} aria-hidden="true">
          🗝
        </span>
        <div>
          <h2>Notes Gate (Safe Word)</h2>
          <p>
            Hide the main app behind Daily Notes and unlock it by typing your safe word.
          </p>
        </div>
      </div>

      <div className={styles.card}>
        <div className={styles.statusRow}>
          <div>
            <h3>Gate status</h3>
            <p className={styles.subtext}>
              {configured
                ? `Active on this device${updatedAt ? ` · updated ${new Date(updatedAt).toLocaleDateString()}` : ''}`
                : 'Not set yet — home page opens directly until you save a safe word.'}
            </p>
          </div>
          <span
            className={`${styles.badge} ${
              configured ? styles.badgeActive : styles.badgeMuted
            }`}
          >
            {configured ? 'Active' : 'Off'}
          </span>
        </div>

        <p className={styles.privacyNote}>
          Stored only as a one-way salted SHA-256 hash on this browser. Typing it in Daily Notes (Search or New Note) unlocks the app without saving the word as a note.
        </p>

        <form onSubmit={handleSave} className={styles.form}>
          <label>
            {configured ? 'New safe word (replaces existing)' : 'Safe word'}
            <div className={styles.inputRow}>
              <input
                type={showInputs ? 'text' : 'password'}
                value={safeWord}
                onChange={(e) => setSafeWord(e.target.value)}
                placeholder="Enter a memorable word or phrase"
                autoComplete="off"
                minLength={MIN_SAFE_WORD_LENGTH}
                maxLength={MAX_SAFE_WORD_LENGTH}
                required
                disabled={isSaving}
              />
              <button
                type="button"
                className={styles.ghostBtn}
                onClick={() => setShowInputs((v) => !v)}
              >
                {showInputs ? 'Hide' : 'Show'}
              </button>
            </div>
          </label>

          <label>
            Confirm safe word
            <input
              type={showInputs ? 'text' : 'password'}
              value={confirmWord}
              onChange={(e) => setConfirmWord(e.target.value)}
              placeholder="Type the safe word again"
              autoComplete="off"
              minLength={MIN_SAFE_WORD_LENGTH}
              maxLength={MAX_SAFE_WORD_LENGTH}
              required
              disabled={isSaving}
            />
          </label>

          <div className={styles.actions}>
            <button type="submit" className={styles.primaryBtn} disabled={isSaving}>
              {isSaving
                ? 'Saving...'
                : configured
                  ? 'Update safe word'
                  : 'Save safe word'}
            </button>

            {configured ? (
              <>
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  onClick={handleLockAndTest}
                >
                  Lock &amp; open Notes
                </button>
                <button
                  type="button"
                  className={styles.dangerBtn}
                  onClick={handleRemove}
                >
                  Remove safe word
                </button>
              </>
            ) : null}
          </div>
        </form>

        {error ? (
          <p className={styles.error} role="alert">
            {error}
          </p>
        ) : null}
        {message ? (
          <p className={styles.success} role="status">
            {message}
          </p>
        ) : null}
      </div>
    </section>
  );
}
