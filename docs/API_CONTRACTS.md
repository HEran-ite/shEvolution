# API contracts

Base: `/api` · Auth: Bearer Supabase JWT unless noted · Errors: `{ error: { code, message, details } }`

Types live in `packages/shared`. Keep this file in sync when routes change.

## Health / public

| Method | Path | Auth | Notes |
|--------|------|------|-------|
| GET | `/api/health` | no | `{ ok: true, ts }` |
| GET | `/l/:token` | no | Alert location page; **410** after 10 min |
| POST | `/api/ussd` | Africa's Talking | USSD callback |

## OAuth / Gmail

| Method | Path | Body / query | Response |
|--------|------|--------------|----------|
| GET | `/api/oauth/google/status` | Bearer optional | `{ configured, connected, demo, mode, email?, connectedAt?, requiresSignIn }` · `mode`: `demo` \| `oauth` \| null |
| POST | `/api/oauth/google/begin` | Bearer **required** when configured | `{ url, redirectUri }` · PKCE bound to user; **401** if unsigned; **400** if OAuth not configured |
| GET | `/api/oauth/google/start` | — | legacy redirect start (prefer `POST /begin`); **400** if not configured |
| GET | `/api/oauth/google/callback` | code, state | redirect to `WEB_ORIGIN/assistant?gmail=1` (or `?gmail=error`) |
| POST | `/api/oauth/google/demo` | Bearer optional | demo connect (synthetic alerts; memory-only) |
| DELETE | `/api/oauth/google` | Bearer optional | 204 · revoke + clear memory/DB |
| POST | `/api/gmail/summary` | Bearer optional | `{ alerts: GmailAlert[], source?, messageCount?, email? }` · requires connected inbox |

`GmailAlert`: `{ type, date, sender, evidence_snippet?, action }`  
`type`: `new_signin | password_change | recovery_change | breach_notice | 2fa_change | other`  

Web builds a **daily email security brief** in the Assistant chat from this summary (client-side; consent first). Real OAuth tokens persist encrypted in `oauth_tokens` (service role + `TOKEN_KMS_KEY`). Demo tokens stay in-memory. Setup: `docs/GMAIL_OAUTH_SETUP.md`.

## Chat / TTS

| Method | Path | Body | Response |
|--------|------|------|----------|
| POST | `/api/chat` | `{ lang, messages[] }` | SSE stream of assistant tokens + final `{ reply, citations[] }` |
| POST | `/api/tts` | `{ text, lang }` text ≤1000 | `audio/mpeg` or **501** if lang unsupported |

Citations: `{ instrument, article, url }`

## Exposure

| Method | Path | Body | Response |
|--------|------|------|----------|
| POST | `/api/exposure/ingest` | multipart ZIP / `{ source: demo\|export }` (url/screenshots → **403** unless `ENABLE_UNVERIFIED_SOURCES`) | `{ batchId, expiresAt }` · batches auto-purge after 24h |
| POST | `/api/exposure/analyze` | `{ batchId }` | `{ jobId }` |
| GET | `/api/exposure/chains/:batchId` | — | graph JSON (SRS §3.3) |
| PATCH | `/api/exposure/inferences/:id` | `{ status: "fixed" \| "dismissed" }` | updated inference + risk |

## Evidence / custody

| Method | Path | Body | Response |
|--------|------|------|----------|
| POST | `/api/evidence` | multipart `ciphertext` plus `{ consent: "true", sha256, deviceTime, mime, source, fileName, sizeBytes, salt, iv }` | `{ id, sha256, chainHash, receivedAt, persistence: "supabase"\|"memory" }` — durable when signed-in + `SUPABASE_SERVICE_ROLE_KEY`; otherwise in-memory demo |
| GET | `/api/evidence` | — | `{ items: EvidenceMetadata[], persistence }`; metadata only |
| GET | `/api/evidence/:id/blob` | — | `{ id, sha256, mime, fileName, sizeBytes, deviceTime?, receivedAt, salt, iv, signedUrl?, ciphertextB64?, expiresAt? }`; durable vault returns a 60s Storage signed URL; memory demo returns `ciphertextB64` |
| DELETE | `/api/evidence/:id` | — | `{ id, custody }` — removes ciphertext (+ Storage object when durable); appends custody action `deleted` |
| GET | `/api/custody` | optional `?evidenceId=` | `{ entries: CustodyEntry[] }` |
| GET | `/api/custody/verify` | — | `{ mode, ok, rows? }` — recomputes durable chain via `verify_custody_chain` |
| POST | `/api/evidence/exported` | `{ itemIds[] }` | `{ entries: CustodyEntry[] }` |
| POST | `/api/evidence/summary` | `{ itemIds[], userNotes?, metadata? }` | court-oriented pack JSON: `document_title`, `purpose`, `methodology`, `factual_narrative` (+ `incident_summary` alias), `chronology[]`, `conduct_labels[]`, `exhibit_schedule[]` (EX-00N, sha256, times), `integrity_statement`, `authentication_notes` (Proc. 958/2016 Arts. 33–34 when retrieved), `applicable_provisions[]` (`instrument`,`article`,`relevance`), `limitations`, `disclaimer`, `summary_source` (`llm` \| `metadata_fallback`). If Gemini/RAG fails, returns a deterministic metadata-only fallback so FE-12 pack generation still works. |

All evidence and custody routes require a verified Supabase JWT when Auth is enabled. The API derives `user_id` from that JWT and never accepts it from request data. The summary request contains selected item IDs and user-approved notes (plus optional client metadata for the demo pack). Passphrases and plaintext evidence are not accepted on upload/summary.

## Media / takedown

| Method | Path | Body | Response |
|--------|------|------|----------|
| POST | `/api/media/scan` | `{ evidenceId, plaintextUpload }` | `{ jobId }` |
| GET | `/api/takedown/:evidenceId` | — | `TakedownChannel[]` |

`TakedownChannel`: `{ platform, formUrl, prefilledText, channel: "form" \| "email" \| "stopncii" }`

## Privacy / settings (Melekte · BE-V2)

| Method | Path | Body | Response |
|--------|------|------|----------|
| POST | `/api/privacy/export` | `{ categories: ["profile"], confirmed: boolean }` | JSON download of profile prefs; **403** `CONSENT_REQUIRED` if `require_export_consent` and `confirmed !== true` |

Profile preference reads/writes go through the Supabase client + RLS (`profiles`), not REST, except export which is server-side with the user's JWT.

## Jobs / alerts / account

| Method | Path | Body | Response |
|--------|------|------|----------|
| GET | `/api/jobs/:id` | — | `{ status, resultId?, error? }` status: `queued\|running\|done\|failed` |
| POST | `/api/alert` | `{ locationLabel, contactIds? }` | `{ alertId, expiresAt }` |
| DELETE | `/api/me` | — | 204 — deletes all user data |

## Limits (enforce server-side)

- Screenshots: ≤10 MB each, ≤30 per batch, JPEG/PNG/WebP  
- Export ZIP: ≤200 MB  
- Evidence image ≤10 MB; video/audio ≤100 MB  
- TTS text ≤1000 chars  
- Gmail: max 50 messages, headers + snippet only  
