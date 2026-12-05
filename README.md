# SHEvolution (Biruh-Enat)

Privacy-first safety companion for Ethiopian women — hackathon build (Track 3, 2026).  
**Public name:** SHEvolution · **Internal:** Biruh-Enat  
**Stack:** React + Vite + TypeScript · Node.js + Express · Supabase · Gemini / OpenAI adapter

> Demo uses **synthetic data and fictional accounts only**.

## Start here (humans + AI)

| Doc | Why |
|-----|-----|
| [`AGENTS.md`](./AGENTS.md) | Rules every Cursor/Claude/AI session must follow |
| [`ARCHITECTURE.md`](./ARCHITECTURE.md) | System design, folders, boundaries |
| [`docs/OWNERSHIP.md`](./docs/OWNERSHIP.md) | Who owns which feature |
| [`docs/API_CONTRACTS.md`](./docs/API_CONTRACTS.md) | Endpoint contracts |
| [`docs/DATABASE.md`](./docs/DATABASE.md) | Schema + RLS |
| [`docs/PRIVACY.md`](./docs/PRIVACY.md) | Privacy checklist |
| [`docs/CONVENTIONS.md`](./docs/CONVENTIONS.md) | Naming & code style |
| [`docs/features/`](./docs/features/) | Per-feature build briefs (F1–F4) |

Cursor rules live in [`.cursor/rules/`](./.cursor/rules/) and auto-attach for matching files.

## Repo layout

```
apps/web          React PWA (mobile-first)
apps/api          Express API
packages/shared   Types, Zod schemas, route constants, error codes
supabase/         Migrations
docs/             Contracts & feature briefs
```

## Team (build day)

| Person | Owns |
|--------|------|
| Heran | Assistant |
| Yordi | Exposure Chain, USSD exploration, architecture/GitHub |
| Melekte | Settings, privacy, Supabase |
| Zeni | Home, Evidence vault |
| Hiwot | SOS, UI/UX |

## Setup (after secrets are shared)

```bash
npm install
cp .env.example apps/api/.env
cp .env.example apps/web/.env   # keep only VITE_* keys in web
npm run dev:api
npm run dev:web
```

Web: http://localhost:5173 · API: http://localhost:8787/api/health  
Demo assistant UI (static): http://localhost:8787/ and http://localhost:8787/assistant

Full env checklist: [`docs/DEPLOY_ENV.md`](./docs/DEPLOY_ENV.md).

### Supabase (required for signed-in Evidence)

Without these migrations, local Evidence still works (in-memory). **Production with `SUPABASE_SERVICE_ROLE_KEY` will 500 on Evidence** until the vault SQL is applied.

In the Supabase SQL editor (project linked by `SUPABASE_URL`), run in order:

1. `supabase/migrations/20261205140000_oauth_tokens.sql` — Gmail token store  
2. `supabase/migrations/20261205150000_evidence_vault.sql` — `evidence_items`, `custody_log`, `vault` bucket  
3. `supabase/migrations/20261205160000_fix_custody_digest.sql` — **required if uploads show** `digest(bytea, unknown)` (Sync recordings + file upload both use this)

Schema details: [`docs/DATABASE.md`](./docs/DATABASE.md).

On the **API** (Render / local): set `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` (server-only — never ship to the web app).

### Deploy (Vercel + Render)

| Host | Role |
|------|------|
| **Vercel** | Web PWA (`shevolution-b9p9.vercel.app`) + optional `/api` Node proxy |
| **Render** | Express API (`shevolution-xouv.onrender.com`) |

**Vercel** (Production + Preview → then redeploy):

- `VITE_API_BASE` = `https://<render-service>.onrender.com/api` (baked at build time)
- `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`
- Optional fallback: `API_PROXY_TARGET` = `https://<render-service>.onrender.com` (no `/api`) and/or `GEMINI_API_KEY` + `DEMO_MODE=false` so `/api` can run in-function if Render is down

**Render**:

- `WEB_ORIGIN` = your Vercel URL (CORS)
- `PUBLIC_BASE_URL` = this Render service URL
- `GEMINI_API_KEY`, Supabase keys (incl. **service role** for durable Evidence)
- Health check path: `/api/health`

## Story spine (demo)

1. **Prevention** — Exposure Chain + assistant + Gmail alerts  
2. **During** — Evidence vault → court-presentable PDF  
3. **After** — Takedown helpers + StopNCII  
4. **Last resort** — SOS / safe word + trusted contacts  

She stays in control: the app only sees what she shares; nothing goes out without her tap.

Consent first. She chooses every item. Ciphertext in vault. Neutral SMS. Quick exit. Synthetic demo data.
