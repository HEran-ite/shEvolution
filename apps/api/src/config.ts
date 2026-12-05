import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

/** Load apps/api/.env first, then repo-root .env as fallback (no overwrite). */
const here = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(here, "../.env") });
dotenv.config({ path: path.join(here, "../../../.env") });

function req(name: string, fallback = ""): string {
  return process.env[name]?.trim() || fallback;
}

export const config = {
  port: Number(process.env.PORT || 8787),
  demoMode: (process.env.DEMO_MODE || "true").toLowerCase() === "true",
  /**
   * When false (default), reject exposure sources `url` and `screenshots`.
   * Only owner ZIP export + Demo profile are allowed — anti-stalking.
   */
  enableUnverifiedSources:
    (process.env.ENABLE_UNVERIFIED_SOURCES || "false").toLowerCase() ===
    "true",
  gemini: {
    apiKey: req("GEMINI_API_KEY"),
    /** Free-tier Flash-Lite — higher RPD for demos (~500/day). */
    model: req("GEMINI_MODEL", "gemini-3.5-flash-lite"),
    embedModel: req("GEMINI_EMBED_MODEL", "gemini-embedding-001"),
  },
  openai: {
    apiKey: req("OPENAI_API_KEY"),
    /** Free moderation endpoint (images + text). */
    moderationModel: req("OPENAI_MODERATION_MODEL", "omni-moderation-latest"),
  },
  moderation: {
    threshold: Number(process.env.MODERATION_THRESHOLD || 0.5),
  },
  /** Shared team Supabase — schema/RLS owned by Melekte; Exposure still in-memory for demo. */
  supabase: {
    url: req("SUPABASE_URL"),
    anonKey: req("SUPABASE_ANON_KEY"),
    serviceRoleKey: req("SUPABASE_SERVICE_ROLE_KEY"),
  },
  /** Google Cloud Text-to-Speech API key (optional). Demo falls back to translate TTS. */
  googleTtsApiKey: req("GOOGLE_TTS_API_KEY"),
  webOrigin: req("WEB_ORIGIN", "http://localhost:5173"),
  publicBaseUrl: req("PUBLIC_BASE_URL", "http://localhost:8787"),
  /** AES key material for OAuth refresh tokens at rest (hex or passphrase). */
  tokenKmsKey: req("TOKEN_KMS_KEY"),
  googleOAuth: {
    clientId: req("GOOGLE_CLIENT_ID"),
    clientSecret: req("GOOGLE_CLIENT_SECRET"),
    redirectUri: req(
      "GOOGLE_REDIRECT_URI",
      "http://localhost:8787/api/oauth/google/callback",
    ),
  },
} as const;

function isRealGoogleCredential(value: string): boolean {
  const v = value.trim();
  if (!v) return false;
  if (/^PASTE/i.test(v)) return false;
  if (/^YOUR[_-]/i.test(v)) return false;
  if (v.includes("example") || v.includes("changeme")) return false;
  return true;
}

export function googleOAuthConfigured(): boolean {
  return (
    isRealGoogleCredential(config.googleOAuth.clientId) &&
    isRealGoogleCredential(config.googleOAuth.clientSecret)
  );
}

export function geminiReady(): boolean {
  return Boolean(config.gemini.apiKey) || config.demoMode;
}

export function moderationReady(): boolean {
  return (
    Boolean(config.openai.apiKey) ||
    Boolean(config.gemini.apiKey) ||
    config.demoMode
  );
}

export function supabaseConfigured(): boolean {
  return Boolean(config.supabase.url && config.supabase.anonKey);
}
