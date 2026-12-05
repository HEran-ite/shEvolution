# Deploy environment variables

## Vercel (web)

Set these in **Project → Settings → Environment Variables** (Production + Preview), then **redeploy**:

| Name | Example | When |
|------|---------|------|
| `GEMINI_API_KEY` | from Google AI Studio | **Required if Render is down** — runs Express chat inside Vercel `/api` |
| `DEMO_MODE` | `false` | With in-Vercel API |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Optional |
| `OPENAI_API_KEY` | optional | Moderation |
| `SUPABASE_URL` / `SUPABASE_ANON_KEY` / `SUPABASE_SERVICE_ROLE_KEY` | Supabase | Auth + OAuth token persist |
| `TOKEN_KMS_KEY` | `openssl rand -hex 32` | Encrypt OAuth refresh tokens |
| `WEB_ORIGIN` | `https://shevolution-b9p9.vercel.app` | Gmail OAuth return |
| `API_PROXY_TARGET` | `https://YOUR-API.onrender.com` | Optional — if set, `/api` proxies to Render instead of in-function Express |
| `VITE_SUPABASE_URL` | `https://xxxx.supabase.co` | Auth / settings (build-time) |
| `VITE_SUPABASE_ANON_KEY` | anon / publishable key | Auth / settings (build-time) |
| `VITE_API_BASE` | `https://shevolution-xouv.onrender.com/api` | Production web → Render API directly |

`api/[...path].ts` (Node): **proxy** when `API_PROXY_TARGET` is set, otherwise **runs Express in the function**.  
`VITE_*` are baked in at **build** time.

Also set **Node.js Version** to `22.x` and **Root Directory** empty (repo root).

> Note: `daily-notes-api.onrender.com` was suspended — until you unsuspend/redeploy Render, put `GEMINI_API_KEY` on Vercel so chat works.

## Render (API)

| Name | Notes |
|------|--------|
| `DEMO_MODE` | `false` |
| `GEMINI_API_KEY` | required for chat |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` |
| `OPENAI_API_KEY` | moderation |
| `SUPABASE_URL` / `SUPABASE_ANON_KEY` | auth + privacy export |
| `SUPABASE_SERVICE_ROLE_KEY` | server-only — Evidence vault Storage + `oauth_tokens` (never ship to web) |
| `WEB_ORIGIN` | Vercel app URL, e.g. `https://shevolution-b9p9.vercel.app` (CORS / OAuth return) |
| `PUBLIC_BASE_URL` | this Render service URL |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Gmail read-only OAuth (optional; demo inbox works without) |
| `GOOGLE_REDIRECT_URI` | `https://<api>.onrender.com/api/oauth/google/callback` |
| `TOKEN_KMS_KEY` | 64 hex chars (`openssl rand -hex 32`) — encrypts OAuth refresh tokens |

Do **not** set `PORT` on Render (platform provides it).  
Health check path: `/api/health`.

Gmail daily update: Assistant uses `POST /api/gmail/summary` via Vercel Edge proxy (`API_PROXY_TARGET`). Without Google creds, use **Connect demo inbox**. Full live setup: [`docs/GMAIL_OAUTH_SETUP.md`](./GMAIL_OAUTH_SETUP.md).

## Local

```bash
cp .env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
# fill secrets in both files
```
