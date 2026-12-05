import { useState } from 'react';
import { setVaultPassphrase } from '../../lib/vault-session';
import { PassphraseField } from './PassphraseField';

type VaultUnlockPanelProps = {
  mode?: 'create' | 'unlock';
};

/**
 * Gate before Add / Pack / decrypt actions.
 * Create = first unlock this tab; Unlock = re-enter the same vault passphrase.
 */
export function VaultUnlockPanel({ mode = 'create' }: VaultUnlockPanelProps) {
  const [passphrase, setPassphrase] = useState('');
  const [confirm, setConfirm] = useState('');
  const [acknowledged, setAcknowledged] = useState(false);
  const [error, setError] = useState('');

  const isCreate = mode === 'create';

  function unlock() {
    const next = passphrase.trim();
    if (next.length < 6) {
      setError('Use at least 6 characters for your vault passphrase.');
      return;
    }
    if (isCreate && next !== confirm.trim()) {
      setError('Passphrase and confirmation do not match.');
      return;
    }
    if (!acknowledged) {
      setError('Please confirm you understand this passphrase cannot be recovered.');
      return;
    }
    setVaultPassphrase(next);
    setPassphrase('');
    setConfirm('');
    setError('');
  }

  return (
    <section className="evidence-panel evidence-vault-unlock" aria-labelledby="vault-unlock-title">
      <div className="evidence-detail-privacy evidence-detail-privacy--warn">
        <strong>Do not forget this passphrase.</strong>
        <span>
          It is the only key to decrypt your evidence (listen, view, or make a pack). Daily Notes never
          stores it and cannot reset it. Use the eye icon to double-check what you typed.
        </span>
      </div>

      <div className="evidence-subsection-heading">
        <h2 id="vault-unlock-title">
          {isCreate ? 'Create your vault passphrase' : 'Unlock your evidence vault'}
        </h2>
      </div>
      <p className="evidence-panel__lead">
        {isCreate
          ? 'Choose one passphrase for every file — like one locker key. Unlock keeps the key in this tab so you can preview recordings and build packs. Lock clears the key from memory; encrypted files stay saved.'
          : 'Enter the same passphrase you used when encrypting. Unlock = key in this tab’s memory. Lock = clear the key. Files stay encrypted on the server either way.'}
      </p>

      <PassphraseField
        label="Vault passphrase"
        value={passphrase}
        onChange={(value) => {
          setPassphrase(value);
          if (error) setError('');
        }}
        placeholder="At least 6 characters"
        hint="Tap the eye to glance at what you typed before locking it in."
      />

      {isCreate && (
        <PassphraseField
          label="Confirm passphrase"
          value={confirm}
          onChange={(value) => {
            setConfirm(value);
            if (error) setError('');
          }}
          placeholder="Type it again"
        />
      )}

      <label className="evidence-consent">
        <input
          type="checkbox"
          checked={acknowledged}
          onChange={(event) => {
            setAcknowledged(event.target.checked);
            if (error) setError('');
          }}
        />
        <span>
          I understand that if I forget this passphrase, my encrypted evidence cannot be recovered,
          and the app cannot reset it for me.
        </span>
      </label>

      {error && (
        <p className="evidence-upload-status evidence-upload-status--error" role="alert">
          {error}
        </p>
      )}

      <div className="evidence-upload-actions">
        <button
          className="evidence-button evidence-button--primary"
          type="button"
          onClick={unlock}
          disabled={
            passphrase.trim().length < 6 ||
            !acknowledged ||
            (isCreate && confirm.trim().length < 6)
          }
        >
          {isCreate ? 'Create & unlock vault' : 'Unlock vault'}
        </button>
        <span className="evidence-upload-hint">
          Never sent to the server. Cleared on Quick Exit or when you close this tab.
        </span>
      </div>
    </section>
  );
}
