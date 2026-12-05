/**
 * FE-5 — Encrypted assistant chat persistence (signed-in only).
 * Ciphertext stays on-device; passphrase/key material never leaves the browser.
 */
import { encryptJson, decryptJson } from './vault-crypto';

const KEY_PREFIX = 'dn.chat.key.v1.';
const BLOB_PREFIX = 'dn.chat.blob.v1.';
const MAX_ITEMS = 80;

export type StoredChatMessage = {
  role: 'user' | 'assistant' | 'system';
  content: string;
};

/** Text-only thread rows (no blob: URLs). */
export type StoredThreadText = {
  id: string;
  kind: 'assistant' | 'user';
  text: string;
  time: string;
  citations?: Array<{ instrument?: string; article?: string; url?: string }>;
};

type ChatPayload = {
  v: 1;
  savedAt: string;
  history: StoredChatMessage[];
  items: StoredThreadText[];
};

function keyStorageKey(userId: string) {
  return `${KEY_PREFIX}${userId}`;
}

function blobStorageKey(userId: string) {
  return `${BLOB_PREFIX}${userId}`;
}

function getOrCreatePassphrase(userId: string): string {
  const k = keyStorageKey(userId);
  try {
    const existing = localStorage.getItem(k);
    if (existing && existing.length >= 32) return existing;
  } catch {
    /* ignore */
  }
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const pass = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
  try {
    localStorage.setItem(k, pass);
  } catch {
    /* quota / private mode */
  }
  return pass;
}

export function toStoredThreadItems(
  items: Array<{
    id: string;
    kind: string;
    text?: string;
    time?: string;
    citations?: StoredThreadText['citations'];
  }>,
): StoredThreadText[] {
  return items
    .filter(
      (i): i is StoredThreadText =>
        (i.kind === 'user' || i.kind === 'assistant') &&
        typeof i.text === 'string' &&
        typeof i.time === 'string',
    )
    .slice(-MAX_ITEMS);
}

export async function saveEncryptedChat(
  userId: string,
  data: { history: StoredChatMessage[]; items: StoredThreadText[] },
): Promise<void> {
  if (!userId) return;
  const pass = getOrCreatePassphrase(userId);
  const payload: ChatPayload = {
    v: 1,
    savedAt: new Date().toISOString(),
    history: data.history.slice(-MAX_ITEMS),
    items: data.items.slice(-MAX_ITEMS),
  };
  const enc = await encryptJson(payload, pass);
  try {
    localStorage.setItem(blobStorageKey(userId), JSON.stringify(enc));
  } catch {
    /* ignore quota */
  }
}

export async function loadEncryptedChat(
  userId: string,
): Promise<{ history: StoredChatMessage[]; items: StoredThreadText[] } | null> {
  if (!userId) return null;
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(blobStorageKey(userId));
  } catch {
    return null;
  }
  if (!raw) return null;
  try {
    const enc = JSON.parse(raw) as {
      saltB64: string;
      ivB64: string;
      ciphertextB64: string;
    };
    const pass = getOrCreatePassphrase(userId);
    const payload = await decryptJson<ChatPayload>(enc, pass);
    if (!payload || payload.v !== 1) return null;
    return {
      history: Array.isArray(payload.history) ? payload.history : [],
      items: Array.isArray(payload.items) ? payload.items : [],
    };
  } catch {
    return null;
  }
}

export function clearEncryptedChat(userId: string): void {
  if (!userId) return;
  try {
    localStorage.removeItem(blobStorageKey(userId));
    // Keep device key so a re-login on same device can rotate cleanly if needed;
    // wipe key too for full logout privacy.
    localStorage.removeItem(keyStorageKey(userId));
  } catch {
    /* ignore */
  }
}
