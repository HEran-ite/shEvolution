# Deploy environment variables

## Vercel (web)

Set these in **Project → Settings → Environment Variables** (Production + Preview), then **redeploy**:

| Name | Example | When |
|------|---------|------|
| `API_PROXY_TARGET` | `https://YOUR-API.onrender.com` | **Required** — Edge proxy at `/api/*` → Render (no `/api` suffix) |
| `VITE_SUPABASE_URL` | `https://xxxx.supabase.co` | Auth / settings |
| `VITE_SUPABASE_ANON_KEY` | anon / publishable key | Auth / settings |
| `VITE_API_BASE` | leave as `/api` or unset | Only set if you skip the proxy and call Render directly |

`API_PROXY_TARGET` is read at **runtime** by `api/[...path].ts`.  
`VITE_*` are baked in at **build** time.

Also set **Node.js Version** to `22.x` and **Root Directory** empty (repo root).

## Render (API)

| Name | Notes |
|------|--------|
| `DEMO_MODE` | `false` |
| `GEMINI_API_KEY` | required for chat |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` |
| `OPENAI_API_KEY` | moderation |
| `SUPABASE_URL` / `SUPABASE_ANON_KEY` | auth + privacy export |
| `WEB_ORIGIN` | Vercel app URL, e.g. `https://shevolution-b9p9.vercel.app` (OAuth return) |
| `PUBLIC_BASE_URL` | this Render service URL |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Gmail read-only OAuth (optional; demo inbox works without) |
| `GOOGLE_REDIRECT_URI` | `https://<api>.onrender.com/api/oauth/google/callback` |
| `TOKEN_KMS_KEY` | 64 hex chars (`openssl rand -hex 32`) — encrypts OAuth refresh tokens |
| `SUPABASE_SERVICE_ROLE_KEY` | persists `oauth_tokens` (server-side; never ship to web) |

Do **not** set `PORT` on Render (platform provides it).  
Health check path: `/api/health`.

Gmail daily update: Assistant uses `POST /api/gmail/summary` via Vercel Edge proxy (`API_PROXY_TARGET`). Without Google creds, use **Connect demo inbox**. Full live setup: [`docs/GMAIL_OAUTH_SETUP.md`](./GMAIL_OAUTH_SETUP.md).

## Local

```bash
cp .env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
# fill secrets in both files
```
