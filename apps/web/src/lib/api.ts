import {
  ApiRoutes,
  type ApiErrorBody,
  type GmailAlert,
} from '@biruh-enat/shared';
import { supabase, supabaseConfigured } from './supabase';

export type { GmailAlert };

/**
 * Local: Vite proxies `/api` → Express (`VITE_API_BASE=/api`).
 * Deploy: set `VITE_API_BASE` to the Render origin + `/api`
 *   e.g. https://shevolution-xouv.onrender.com/api
 */
const API_BASE = (import.meta.env.VITE_API_BASE ?? '/api').replace(/\/$/, '');

let accessToken: string | null = null;

export function setAccessToken(token: string | null) {
  accessToken = token;
}

export class ApiError extends Error {
  code: string;
  details: unknown;
  status: number;

  constructor(status: number, body: ApiErrorBody['error']) {
    super(body.message);
    this.status = status;
    this.code = body.code;
    this.details = body.details;
  }
}

function normalizeError(
  _status: number,
  payload: unknown,
  fallback: string,
): ApiErrorBody['error'] {
  if (payload && typeof payload === 'object' && 'error' in payload) {
    const err = (payload as { error: unknown }).error;
    if (typeof err === 'string') {
      return { code: 'INTERNAL', message: err, details: null };
    }
    if (err && typeof err === 'object' && 'message' in err) {
      const e = err as ApiErrorBody['error'];
      return {
        code: e.code || 'INTERNAL',
        message: e.message || fallback,
        details: e.details ?? null,
      };
    }
  }
  return { code: 'INTERNAL', message: fallback, details: null };
}

export async function apiFetch<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  if (
    !headers.has('Content-Type') &&
    init.body &&
    !(init.body instanceof FormData)
  ) {
    headers.set('Content-Type', 'application/json');
  }
  // Prefer explicit token; otherwise attach current Supabase session JWT
  let bearer = accessToken;
  if (!bearer && supabaseConfigured) {
    try {
      const { data } = await supabase.auth.getSession();
      bearer = data.session?.access_token ?? null;
    } catch {
      /* ignore session read failures */
    }
  }
  if (bearer) headers.set('Authorization', `Bearer ${bearer}`);
  else headers.delete('Authorization');

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, { ...init, headers });
  } catch {
    throw new ApiError(503, {
      code: 'NETWORK',
      message:
        'Could not reach the API. On Vercel set GEMINI_API_KEY (in-function API) or API_PROXY_TARGET to a live Render origin, then redeploy.',
      details: null,
    });
  }
  if (!res.ok) {
    let payload: unknown = null;
    try {
      payload = await res.json();
    } catch {
      /* ignore */
    }
    const normalized = normalizeError(
      res.status,
      payload,
      res.statusText || 'Request failed',
    );
    if (normalized.code === 'API_NOT_CONFIGURED') {
      normalized.message =
        'Chat API is not configured for this deploy. On Vercel set GEMINI_API_KEY (and DEMO_MODE=false), or set API_PROXY_TARGET to your Render origin, then redeploy.';
    }
    throw new ApiError(res.status, normalized);
  }

  if (res.status === 204) return undefined as T;
  const contentType = res.headers.get('content-type') ?? '';
  if (contentType.includes('application/json')) return res.json() as Promise<T>;
  throw new ApiError(502, {
    code: 'BAD_RESPONSE',
    message:
      'API returned a non-JSON response. Check API_PROXY_TARGET / VITE_API_BASE points at your Render API.',
    details: null,
  });
}

export type ChatCitation = {
  instrument?: string;
  article?: string;
  url?: string;
};

export type ChatResponse = {
  reply: string;
  citations?: ChatCitation[];
  assistant?: string;
};

export type ChatMessage = { role: 'user' | 'assistant' | 'system'; content: string };

export function postChat(body: {
  lang: string;
  messages: ChatMessage[];
}) {
  return apiFetch<ChatResponse>(ApiRoutes.chat, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export type EvidenceMeta = {
  id: string;
  fileName: string;
  mime: string;
  sha256: string;
  chainHash?: string;
  deviceTime?: string;
  receivedAt: string;
  sizeBytes?: number;
  source?: string;
};

export function listEvidence() {
  return apiFetch<{
    items: EvidenceMeta[];
    persistence?: 'supabase' | 'memory';
    persistenceReason?:
      | 'supabase'
      | 'anonymous'
      | 'no_service_role'
      | 'schema_missing';
    signedIn?: boolean;
  }>(ApiRoutes.evidence);
}

export function uploadEvidence(fd: FormData) {
  return apiFetch<{
    id: string;
    sha256: string;
    chainHash?: string;
    receivedAt: string;
    persistence?: 'supabase' | 'memory';
  }>(ApiRoutes.evidence, { method: 'POST', body: fd });
}

export type EvidenceBlobPayload = {
  id: string;
  sha256: string;
  mime: string;
  fileName: string;
  deviceTime?: string;
  receivedAt: string;
  salt: string;
  iv: string;
  /** Local/memory demo returns base64 inline. */
  ciphertextB64?: string;
  /** Durable vault: short-lived Storage URL (fetch → Blob for decrypt). */
  signedUrl?: string;
  expiresAt?: string;
  ciphertextBlob?: Blob;
};

/** Load encrypted blob for local decrypt (FE-11). Never sends a passphrase. */
export async function getEvidenceBlob(id: string): Promise<EvidenceBlobPayload> {
  const meta = await apiFetch<EvidenceBlobPayload>(ApiRoutes.evidenceBlob(id));
  if (meta.ciphertextB64) return meta;
  if (meta.signedUrl) {
    const res = await fetch(meta.signedUrl);
    if (!res.ok) {
      throw new ApiError(res.status, {
        code: 'STORAGE',
        message: 'Could not download the encrypted file from storage.',
        details: null,
      });
    }
    const ciphertextBlob = await res.blob();
    return { ...meta, ciphertextBlob };
  }
  throw new ApiError(502, {
    code: 'STORAGE',
    message: 'Evidence blob response had neither ciphertext nor a signed URL.',
    details: null,
  });
}

export function deleteEvidence(id: string) {
  return apiFetch<{ id: string; custody?: unknown }>(ApiRoutes.evidenceItem(id), {
    method: 'DELETE',
  });
}

export type EvidencePackSummary = {
  document_title?: string;
  purpose?: string;
  methodology?: string;
  factual_narrative?: string;
  incident_summary?: string;
  chronology?: Array<{
    when_utc?: string;
    what_observed?: string;
    exhibit_ids?: string[];
  }>;
  conduct_labels?: string[];
  exhibit_schedule?: Array<{
    exhibit_id?: string;
    item_id?: string;
    file_name?: string;
    mime_type?: string;
    device_time_utc?: string;
    received_at_utc?: string;
    sha256?: string;
    source?: string;
    neutral_description?: string;
  }>;
  integrity_statement?: string;
  authentication_notes?: string;
  applicable_provisions?: Array<{
    instrument?: string;
    article?: string;
    relevance?: string;
  }>;
  limitations?: string;
  disclaimer?: string;
  error?: string;
};

export function postEvidenceSummary(body: {
  itemIds: string[];
  userNotes?: string;
  metadata?: Array<Record<string, unknown>>;
}) {
  return apiFetch<EvidencePackSummary>(ApiRoutes.evidenceSummary, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export function listCustody(evidenceId?: string) {
  const q = evidenceId
    ? `?evidenceId=${encodeURIComponent(evidenceId)}`
    : '';
  return apiFetch<{
    entries: Array<{
      id?: string;
      userId?: string;
      evidenceId: string;
      ts: string;
      action: string;
      actor?: string;
      prevHash: string;
      entryHash: string;
    }>;
  }>(`${ApiRoutes.custody}${q}`);
}

export function markEvidenceExported(itemIds: string[]) {
  return apiFetch(ApiRoutes.evidence + '/exported', {
    method: 'POST',
    body: JSON.stringify({ itemIds }),
  });
}

export type GmailOAuthStatus = {
  configured: boolean;
  connected: boolean;
  demo: boolean;
  mode: 'demo' | 'oauth' | null;
  email?: string | null;
  connectedAt?: string | null;
  /** True when Google OAuth is wired but she is not signed in to SHEvolution. */
  requiresSignIn?: boolean;
};

export function getGmailOAuthStatus() {
  return apiFetch<GmailOAuthStatus>(ApiRoutes.oauthGoogleStatus, {
    credentials: 'include',
  } as RequestInit);
}

export function connectGmailDemo() {
  return apiFetch<{ connected: boolean; mode: string; connectedAt?: string }>(
    ApiRoutes.oauthGoogleDemo,
    { method: 'POST', body: '{}' },
  );
}

export function disconnectGmail() {
  return apiFetch<void>(ApiRoutes.oauthGoogle, { method: 'DELETE' });
}

export function postGmailSummary() {
  return apiFetch<{
    alerts: GmailAlert[];
    source?: string;
    messageCount?: number;
    email?: string | null;
  }>(ApiRoutes.gmailSummary, {
    method: 'POST',
    body: '{}',
  });
}

/** Start real Google OAuth (requires signed-in Supabase session). */
export function beginGmailOAuth() {
  return apiFetch<{ url: string; redirectUri: string }>(
    ApiRoutes.oauthGoogleBegin,
    { method: 'POST', body: '{}' },
  );
}

/** Full browser navigation URL for legacy OAuth start (not XHR). */
export function gmailOAuthStartUrl() {
  const base = import.meta.env.VITE_API_BASE ?? '/api';
  return `${base}${ApiRoutes.oauthGoogleStart}`;
}

/* ——— Exposure Chain (Yordi · FE-8/9/10) ——— */

export type ExposureIngestResponse = {
  batchId: string;
  expiresAt: string;
  source?: string;
};

export type ExposureJobResult = {
  batchId: string;
  expiresAt?: string;
  chain: {
    fragments: Array<{
      id: string;
      post_ref: string;
      clue_type: string;
      value: string;
      method: string;
      confidence: number;
      posted_at?: string;
    }>;
    inferences: Array<{
      id: string;
      from: string[];
      conclusion: string;
      harm_type: string;
      risk: string;
      fix: { type: string; target: string; instruction: string };
    }>;
  };
  inferenceStatus?: Record<string, 'open' | 'fixed' | 'dismissed'>;
  fallback?: boolean;
  warning?: string;
};

export type JobPollResponse = {
  status: 'queued' | 'running' | 'done' | 'failed';
  resultId?: string;
  error?: string;
  result?: ExposureJobResult;
};

export function ingestExposure(fd: FormData) {
  return apiFetch<ExposureIngestResponse>(ApiRoutes.exposureIngest, {
    method: 'POST',
    body: fd,
  });
}

export function analyzeExposure(batchId: string) {
  return apiFetch<{ jobId: string }>(ApiRoutes.exposureAnalyze, {
    method: 'POST',
    body: JSON.stringify({ batchId }),
  });
}

export function getJob(jobId: string) {
  return apiFetch<JobPollResponse>(ApiRoutes.jobs(jobId));
}

export async function pollJob(
  jobId: string,
  opts?: { intervalMs?: number; timeoutMs?: number },
): Promise<JobPollResponse> {
  const intervalMs = opts?.intervalMs ?? 700;
  const timeoutMs = opts?.timeoutMs ?? 90_000;
  const start = Date.now();
  for (;;) {
    const job = await getJob(jobId);
    if (job.status === 'done' || job.status === 'failed') return job;
    if (Date.now() - start > timeoutMs) {
      throw new ApiError(408, {
        code: 'JOB_FAILED',
        message: 'Analysis timed out — try Demo profile or fewer images',
        details: null,
      });
    }
    await new Promise((r) => setTimeout(r, intervalMs));
  }
}

export function patchExposureInference(
  id: string,
  body: { batchId: string; status: 'fixed' | 'dismissed' },
) {
  return apiFetch<{
    id: string;
    status: string;
    batchId: string;
    inferenceStatus: Record<string, string>;
  }>(ApiRoutes.exposureInference(id), {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}
