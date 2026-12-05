import { useSyncExternalStore } from 'react';
import {
  getVaultPassphrase,
  isVaultUnlocked,
  subscribeVaultSession,
} from '../../lib/vault-session';

function getSnapshot() {
  return getVaultPassphrase();
}

function getServerSnapshot() {
  return null;
}

/** Reactive vault unlock state for this browser tab (memory only). */
export function useVaultSession() {
  const passphrase = useSyncExternalStore(
    subscribeVaultSession,
    getSnapshot,
    getServerSnapshot,
  );

  return {
    passphrase,
    unlocked: isVaultUnlocked(),
  };
}
