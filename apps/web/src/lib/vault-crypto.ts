/** Browser vault crypto — SRS FE-11. Passphrase never leaves the device. */

const PBKDF2_ITERATIONS = 600_000;

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const MAX_AUDIO_VIDEO_BYTES = 100 * 1024 * 1024;

function bufToB64(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof ArrayBuffer ? new Uint8Array(buf) : buf;
  let s = '';
  bytes.forEach((b) => {
    s += String.fromCharCode(b);
  });
  return btoa(s);
}

function b64ToBuf(b64: string): Uint8Array<ArrayBuffer> {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function sha256Hex(data: ArrayBuffer | Blob): Promise<string> {
  const buf =
    data instanceof Blob ? await data.arrayBuffer() : data;
  const digest = await crypto.subtle.digest('SHA-256', buf);
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/** Best-effort clearing for sensitive byte buffers after the caller is done. */
export function clearBytes(bytes: ArrayBuffer | Uint8Array) {
  if (bytes instanceof ArrayBuffer) {
    new Uint8Array(bytes).fill(0);
    return;
  }
  bytes.fill(0);
}

async function deriveKey(passphrase: string, salt: BufferSource) {
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    'raw',
    enc.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export type EncryptedFile = {
  sha256: string;
  saltB64: string;
  ivB64: string;
  /** Multipart-friendly ciphertext. Prefer this over ciphertextB64 for uploads. */
  ciphertextBlob: Blob;
  /** Compatibility field for existing feature callers; uploads use ciphertextBlob. */
  ciphertextB64: string;
  sizeBytes: number;
  mime: string;
  fileName: string;
};

export async function encryptFile(
  file: File,
  passphrase: string,
): Promise<EncryptedFile> {
  const plain = await file.arrayBuffer();
  try {
    const sha256 = await sha256Hex(plain);
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await deriveKey(passphrase, salt as BufferSource);
    const cipherBuf = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv: iv as BufferSource },
      key,
      plain,
    );
    return {
      sha256,
      saltB64: bufToB64(salt),
      ivB64: bufToB64(iv),
      ciphertextBlob: new Blob([cipherBuf], {
        type: 'application/octet-stream',
      }),
      ciphertextB64: bufToB64(cipherBuf),
      sizeBytes: plain.byteLength,
      mime: file.type || 'application/octet-stream',
      fileName: file.name || 'evidence.bin',
    };
  } finally {
    clearBytes(plain);
  }
}

export type DecryptStage = 'load' | 'key' | 'decrypt' | 'hash';

type DecryptBlob = {
  salt: string;
  iv: string;
  /** Prefer blob when uploading; API responses often send base64. */
  ciphertextBlob?: Blob;
  ciphertextB64?: string;
  sha256: string;
  mime: string;
  fileName: string;
};

type PendingDecrypt = {
  resolve: (value: {
    bytes: Uint8Array;
    mime: string;
    fileName: string;
  }) => void;
  reject: (reason?: unknown) => void;
  onStage?: (stage: DecryptStage) => void;
  mime: string;
  fileName: string;
};

let decryptWorker: Worker | null = null;
let decryptReqId = 0;
const pendingDecrypts = new Map<number, PendingDecrypt>();

function getDecryptWorker() {
  if (decryptWorker) return decryptWorker;
  decryptWorker = new Worker(
    new URL('./vault-decrypt.worker.ts', import.meta.url),
    { type: 'module' },
  );
  decryptWorker.onmessage = (event: MessageEvent) => {
    const data = event.data as {
      id: number;
      stage?: DecryptStage;
      ok?: boolean;
      bytes?: ArrayBuffer;
      error?: string;
    };
    const pending = pendingDecrypts.get(data.id);
    if (!pending) return;

    if (data.stage) {
      pending.onStage?.(data.stage);
      return;
    }

    pendingDecrypts.delete(data.id);
    if (data.ok && data.bytes) {
      pending.resolve({
        bytes: new Uint8Array(data.bytes),
        mime: pending.mime,
        fileName: pending.fileName,
      });
      return;
    }
    pending.reject(
      new Error(data.error?.trim() || 'Decrypt failed in background worker'),
    );
  };
  decryptWorker.onerror = (event) => {
    const message = event.message || 'Vault decrypt worker failed';
    for (const [id, pending] of pendingDecrypts) {
      pending.reject(new Error(message));
      pendingDecrypts.delete(id);
    }
  };
  return decryptWorker;
}

/** Main-thread fallback if Workers are unavailable. */
async function decryptToBytesMain(
  blob: DecryptBlob,
  passphrase: string,
  onStage?: (stage: DecryptStage) => void,
) {
  onStage?.('load');
  const salt = b64ToBuf(blob.salt);
  const iv = b64ToBuf(blob.iv);
  const cipher = blob.ciphertextBlob
    ? new Uint8Array(await blob.ciphertextBlob.arrayBuffer())
    : blob.ciphertextB64
      ? b64ToBuf(blob.ciphertextB64)
      : (() => {
          throw new Error('Missing ciphertext for decrypt');
        })();
  onStage?.('key');
  const key = await deriveKey(passphrase, salt);
  let plain: ArrayBuffer;
  onStage?.('decrypt');
  try {
    plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: iv as BufferSource },
      key,
      cipher as BufferSource,
    );
  } catch {
    throw new Error(
      'Wrong vault passphrase, or this ciphertext cannot be decrypted.',
    );
  }
  onStage?.('hash');
  const hex = await sha256Hex(plain);
  if (hex !== blob.sha256.toLowerCase()) {
    throw new Error('Hash mismatch after decrypt — file may be corrupt');
  }
  return {
    bytes: new Uint8Array(plain),
    mime: blob.mime,
    fileName: blob.fileName,
  };
}

/**
 * Decrypt in a Web Worker when possible so PBKDF2 does not freeze the tab UI.
 * Passphrase never leaves the device (worker is same-origin).
 */
export async function decryptToBytes(
  blob: DecryptBlob,
  passphrase: string,
  onStage?: (stage: DecryptStage) => void,
) {
  if (typeof Worker === 'undefined') {
    return decryptToBytesMain(blob, passphrase, onStage);
  }

  try {
    const worker = getDecryptWorker();
    const id = ++decryptReqId;
    const ciphertext = blob.ciphertextBlob
      ? await blob.ciphertextBlob.arrayBuffer()
      : undefined;

    return await new Promise<{
      bytes: Uint8Array;
      mime: string;
      fileName: string;
    }>((resolve, reject) => {
      pendingDecrypts.set(id, {
        resolve,
        reject,
        onStage,
        mime: blob.mime,
        fileName: blob.fileName,
      });

      const payload = {
        id,
        salt: blob.salt,
        iv: blob.iv,
        sha256: blob.sha256,
        passphrase,
        ciphertextB64: ciphertext ? undefined : blob.ciphertextB64,
        ciphertext,
      };

      if (ciphertext) {
        worker.postMessage(payload, [ciphertext]);
      } else {
        worker.postMessage(payload);
      }
    });
  } catch {
    return decryptToBytesMain(blob, passphrase, onStage);
  }
}

export type EncryptedJsonBlob = {
  saltB64: string;
  ivB64: string;
  ciphertextB64: string;
};

/** AES-GCM JSON envelope — used for on-device encrypted chat history (FE-5). */
export async function encryptJson(
  value: unknown,
  passphrase: string,
): Promise<EncryptedJsonBlob> {
  const plain = new TextEncoder().encode(JSON.stringify(value));
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(passphrase, salt as BufferSource);
  const cipherBuf = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    plain,
  );
  return {
    saltB64: bufToB64(salt),
    ivB64: bufToB64(iv),
    ciphertextB64: bufToB64(cipherBuf),
  };
}

export async function decryptJson<T>(
  blob: EncryptedJsonBlob,
  passphrase: string,
): Promise<T> {
  const salt = b64ToBuf(blob.saltB64);
  const iv = b64ToBuf(blob.ivB64);
  const cipher = b64ToBuf(blob.ciphertextB64);
  const key = await deriveKey(passphrase, salt);
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    cipher as BufferSource,
  );
  return JSON.parse(new TextDecoder().decode(plain)) as T;
}
