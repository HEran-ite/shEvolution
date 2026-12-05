/**
 * Device-local Safe Word gate between disguised Daily Notes (/notes) and
 * the main application routes (/, /sos, /settings, etc.).
 *
 * Privacy:
 * - Stores ONLY a salted SHA-256 hash in localStorage (never plaintext).
 * - Session unlock flag lives in sessionStorage and is cleared by Quick Exit.
 * - Fresh browsers stay open on / until a custom Safe Word is set in Settings.
 */

const SAFE_WORD_STORAGE_KEY = 'dn.notesPref.v1';
const GATE_SESSION_KEY = 'dn.session.v1';

export const MIN_SAFE_WORD_LENGTH = 3;
export const MAX_SAFE_WORD_LENGTH = 64;

type StoredSafeWordRecord = {
  saltHex: string;
  hashHex: string;
  updatedAt: string;
};

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function sha256Hex(value: string): Promise<string> {
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    throw new Error(
      'Safe word hashing requires a secure HTTPS or localhost connection.',
    );
  }
  const data = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return bytesToHex(new Uint8Array(digest));
}

export function normalizeSafeWord(input: string): string {
  return input.trim().toLowerCase();
}

function readStoredRecord(): StoredSafeWordRecord | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SAFE_WORD_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredSafeWordRecord>;
    if (
      typeof parsed.saltHex === 'string' &&
      typeof parsed.hashHex === 'string' &&
      parsed.saltHex.length > 0 &&
      parsed.hashHex.length === 64
    ) {
      return {
        saltHex: parsed.saltHex,
        hashHex: parsed.hashHex,
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function hasSafeWordGate(): boolean {
  return readStoredRecord() !== null;
}

export function getSafeWordUpdatedAt(): string | null {
  return readStoredRecord()?.updatedAt || null;
}

export function isSafeWordUnlocked(): boolean {
  if (typeof window === 'undefined') return true;
  if (!hasSafeWordGate()) return true;
  try {
    return window.sessionStorage.getItem(GATE_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

export function unlockSafeWordGate(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(GATE_SESSION_KEY, '1');
  } catch {
    /* ignore storage failures */
  }
}

export function lockSafeWordGate(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(GATE_SESSION_KEY);
  } catch {
    /* ignore storage failures */
  }
}

export async function saveSafeWord(rawWord: string): Promise<string> {
  const normalized = normalizeSafeWord(rawWord);
  if (normalized.length < MIN_SAFE_WORD_LENGTH) {
    throw new Error(
      `Safe word must be at least ${MIN_SAFE_WORD_LENGTH} characters.`,
    );
  }
  if (normalized.length > MAX_SAFE_WORD_LENGTH) {
    throw new Error(
      `Safe word must be ${MAX_SAFE_WORD_LENGTH} characters or fewer.`,
    );
  }

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const saltHex = bytesToHex(salt);
  const hashHex = await sha256Hex(`${saltHex}:${normalized}`);
  const updatedAt = new Date().toISOString();

  const record: StoredSafeWordRecord = { saltHex, hashHex, updatedAt };
  window.localStorage.setItem(SAFE_WORD_STORAGE_KEY, JSON.stringify(record));
  // Keep current session unlocked after saving in Settings
  unlockSafeWordGate();
  return updatedAt;
}

export async function verifySafeWord(candidate: string): Promise<boolean> {
  const record = readStoredRecord();
  if (!record) return false;

  const normalized = normalizeSafeWord(candidate);
  if (!normalized) return false;

  const candidateHash = await sha256Hex(`${record.saltHex}:${normalized}`);
  if (candidateHash.length !== record.hashHex.length) return false;

  let diff = 0;
  for (let i = 0; i < candidateHash.length; i++) {
    diff |= candidateHash.charCodeAt(i) ^ record.hashHex.charCodeAt(i);
  }
  return diff === 0;
}

export function clearSafeWord(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(SAFE_WORD_STORAGE_KEY);
    window.sessionStorage.removeItem(GATE_SESSION_KEY);
  } catch {
    /* ignore storage failures */
  }
}
