/**
 * In-memory vault unlock for this browser tab only (FE-11).
 * One passphrase unlocks every evidence item encrypted with it.
 * The passphrase itself is never written to storage or the API.
 * A non-secret "vault was set up" flag may live in sessionStorage for unlock vs create copy only.
 */

const VAULT_SETUP_FLAG = 'dn_vault_setup';

let vaultPassphrase: string | null = null;
let clearerInstalled = false;
const listeners = new Set<() => void>();

function notify() {
  for (const listener of listeners) listener();
}

function installClearer() {
  if (clearerInstalled || typeof window === 'undefined') return;
  clearerInstalled = true;
  const clear = () => {
    vaultPassphrase = null;
    notify();
  };
  window.addEventListener('pagehide', clear);
}

export function getVaultPassphrase(): string | null {
  installClearer();
  return vaultPassphrase;
}

export function isVaultUnlocked(): boolean {
  return Boolean(getVaultPassphrase());
}

/** True if she has created/unlocked a vault passphrase in this browser session before. */
export function hasVaultBeenSetUp(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.sessionStorage.getItem(VAULT_SETUP_FLAG) === '1';
  } catch {
    return false;
  }
}

/** Remember the vault passphrase for this tab until Quick Exit / close. */
export function setVaultPassphrase(value: string) {
  installClearer();
  const next = value.trim();
  vaultPassphrase = next.length >= 6 ? next : null;
  if (vaultPassphrase && typeof window !== 'undefined') {
    try {
      window.sessionStorage.setItem(VAULT_SETUP_FLAG, '1');
    } catch {
      /* ignore quota / private mode */
    }
  }
  notify();
}

export function clearVaultPassphrase() {
  vaultPassphrase = null;
  notify();
}

export function subscribeVaultSession(listener: () => void) {
  installClearer();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
