/**
 * OAuth token store — memory + optional Supabase oauth_tokens (service role).
 * Refresh tokens are AES-GCM encrypted when TOKEN_KMS_KEY is set.
 */
import {
  createHash,
  createCipheriv,
  createDecipheriv,
  randomBytes,
} from "node:crypto";
import { config } from "../../config.js";
import { supabaseAdmin } from "../../db/admin.js";

export type OAuthMode = "demo" | "oauth";

export type StoredGoogleToken = {
  userId: string;
  mode: OAuthMode;
  /** Encrypted refresh token (oauth mode). Empty for demo. */
  refreshTokenEnc?: string;
  accessToken?: string;
  accessExpiresAt?: number;
  email?: string;
  connectedAt: string;
};

const DEMO_USER = "demo-user";
const store = new Map<string, StoredGoogleToken>();

/** Pending PKCE sessions keyed by OAuth `state`. */
type PkcePending = {
  codeVerifier: string;
  userId: string;
  createdAt: number;
};
const pkcePending = new Map<string, PkcePending>();
const PKCE_TTL_MS = 10 * 60 * 1000;

function kmsKey(): Buffer | null {
  const raw = config.tokenKmsKey;
  if (!raw) return null;
  if (/^[0-9a-fA-F]{64}$/.test(raw)) return Buffer.from(raw, "hex");
  return createHash("sha256").update(raw).digest();
}

/** Encrypt plaintext. If no KMS key, store with `plain:` prefix (dev only). */
export function encryptSecret(plaintext: string): string {
  const key = kmsKey();
  if (!key) {
    return `plain:${plaintext}`;
  }
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const enc = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString("base64")}:${tag.toString("base64")}:${enc.toString("base64")}`;
}

export function decryptSecret(blob: string): string {
  if (blob.startsWith("plain:")) return blob.slice("plain:".length);
  const key = kmsKey();
  if (!key) throw new Error("TOKEN_KMS_KEY required to decrypt oauth token");
  const [, ivB64, tagB64, dataB64] = blob.split(":");
  if (!ivB64 || !tagB64 || !dataB64) throw new Error("Invalid token blob");
  const decipher = createDecipheriv(
    "aes-256-gcm",
    key,
    Buffer.from(ivB64, "base64"),
  );
  decipher.setAuthTag(Buffer.from(tagB64, "base64"));
  return Buffer.concat([
    decipher.update(Buffer.from(dataB64, "base64")),
    decipher.final(),
  ]).toString("utf8");
}

export function savePkce(state: string, codeVerifier: string, userId: string) {
  pkcePending.set(state, {
    codeVerifier,
    userId: userId || DEMO_USER,
    createdAt: Date.now(),
  });
}

export function takePkce(
  state: string,
): { codeVerifier: string; userId: string } | null {
  const row = pkcePending.get(state);
  pkcePending.delete(state);
  if (!row) return null;
  if (Date.now() - row.createdAt > PKCE_TTL_MS) return null;
  return { codeVerifier: row.codeVerifier, userId: row.userId };
}

async function loadFromDb(
  userId: string,
): Promise<StoredGoogleToken | null> {
  if (!supabaseAdmin) return null;
  const { data, error } = await supabaseAdmin
    .from("oauth_tokens")
    .select(
      "user_id, refresh_token_enc, access_token_enc, access_expires_at, email, mode, connected_at, scope",
    )
    .eq("user_id", userId)
    .eq("provider", "google")
    .maybeSingle();
  if (error || !data) return null;
  return {
    userId: data.user_id,
    mode: (data.mode as OAuthMode) || "oauth",
    refreshTokenEnc: data.refresh_token_enc || undefined,
    accessToken: data.access_token_enc
      ? decryptSecret(data.access_token_enc)
      : undefined,
    accessExpiresAt: data.access_expires_at
      ? new Date(data.access_expires_at).getTime()
      : undefined,
    email: data.email || undefined,
    connectedAt: data.connected_at || new Date().toISOString(),
  };
}

async function saveToDb(token: StoredGoogleToken): Promise<void> {
  if (!supabaseAdmin || token.userId === DEMO_USER) return;
  if (token.mode === "demo") {
    // Demo stays memory-only
    return;
  }
  if (!token.refreshTokenEnc) return;
  await supabaseAdmin.from("oauth_tokens").upsert(
    {
      user_id: token.userId,
      provider: "google",
      refresh_token_enc: token.refreshTokenEnc,
      access_token_enc: token.accessToken
        ? encryptSecret(token.accessToken)
        : null,
      access_expires_at: token.accessExpiresAt
        ? new Date(token.accessExpiresAt).toISOString()
        : null,
      email: token.email ?? null,
      scope: "https://www.googleapis.com/auth/gmail.readonly",
      mode: token.mode,
      connected_at: token.connectedAt,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id,provider" },
  );
}

async function deleteFromDb(userId: string): Promise<void> {
  if (!supabaseAdmin || userId === DEMO_USER) return;
  await supabaseAdmin
    .from("oauth_tokens")
    .delete()
    .eq("user_id", userId)
    .eq("provider", "google");
}

export function getGoogleToken(userId = DEMO_USER): StoredGoogleToken | null {
  return store.get(userId) ?? null;
}

/** Memory first; hydrate from Supabase when missing (real users). */
export async function getGoogleTokenAsync(
  userId = DEMO_USER,
): Promise<StoredGoogleToken | null> {
  const mem = store.get(userId);
  if (mem) return mem;
  if (userId === DEMO_USER) return null;
  const row = await loadFromDb(userId);
  if (row) store.set(userId, row);
  return row;
}

export function setGoogleToken(token: StoredGoogleToken) {
  const id = token.userId || DEMO_USER;
  store.set(id, { ...token, userId: id });
  void saveToDb({ ...token, userId: id }).catch((err) => {
    console.warn("[oauth] persist failed:", err instanceof Error ? err.message : err);
  });
}

export function clearGoogleToken(userId = DEMO_USER) {
  store.delete(userId);
  void deleteFromDb(userId).catch(() => undefined);
}

export function isGoogleConnected(userId = DEMO_USER): boolean {
  return store.has(userId);
}

export async function isGoogleConnectedAsync(
  userId = DEMO_USER,
): Promise<boolean> {
  if (store.has(userId)) return true;
  const row = await getGoogleTokenAsync(userId);
  return Boolean(row);
}

export { DEMO_USER };
