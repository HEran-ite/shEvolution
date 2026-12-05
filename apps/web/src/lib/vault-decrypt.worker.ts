/** Off-main-thread vault decrypt so the UI pulse can keep ticking (FE-11). */

const PBKDF2_ITERATIONS = 600_000;

function b64ToBuf(b64: string): Uint8Array<ArrayBuffer> {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function sha256Hex(data: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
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

export type WorkerDecryptRequest = {
  id: number;
  salt: string;
  iv: string;
  ciphertextB64?: string;
  ciphertext?: ArrayBuffer;
  sha256: string;
  passphrase: string;
};

export type WorkerDecryptResponse =
  | { id: number; stage: 'load' | 'key' | 'decrypt' | 'hash' }
  | {
      id: number;
      ok: true;
      bytes: ArrayBuffer;
    }
  | {
      id: number;
      ok: false;
      error: string;
    };

self.onmessage = (event: MessageEvent<WorkerDecryptRequest>) => {
  void (async () => {
    const msg = event.data;
    try {
      (self as DedicatedWorkerGlobalScope).postMessage({
        id: msg.id,
        stage: 'load',
      } satisfies WorkerDecryptResponse);

      const salt = b64ToBuf(msg.salt);
      const iv = b64ToBuf(msg.iv);
      const cipher = msg.ciphertext
        ? new Uint8Array(msg.ciphertext)
        : msg.ciphertextB64
          ? b64ToBuf(msg.ciphertextB64)
          : null;
      if (!cipher) {
        throw new Error('Missing ciphertext for decrypt');
      }

      (self as DedicatedWorkerGlobalScope).postMessage({
        id: msg.id,
        stage: 'key',
      } satisfies WorkerDecryptResponse);

      const key = await deriveKey(msg.passphrase, salt as BufferSource);

      (self as DedicatedWorkerGlobalScope).postMessage({
        id: msg.id,
        stage: 'decrypt',
      } satisfies WorkerDecryptResponse);

      let plain: ArrayBuffer;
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

      (self as DedicatedWorkerGlobalScope).postMessage({
        id: msg.id,
        stage: 'hash',
      } satisfies WorkerDecryptResponse);

      const hex = await sha256Hex(plain);
      if (hex !== msg.sha256.toLowerCase()) {
        throw new Error('Hash mismatch after decrypt — file may be corrupt');
      }

      (self as DedicatedWorkerGlobalScope).postMessage(
        { id: msg.id, ok: true, bytes: plain } satisfies WorkerDecryptResponse,
        [plain],
      );
    } catch (error) {
      (self as DedicatedWorkerGlobalScope).postMessage({
        id: msg.id,
        ok: false,
        error:
          error instanceof Error && error.message.trim()
            ? error.message
            : 'Decrypt failed',
      } satisfies WorkerDecryptResponse);
    }
  })();
};
