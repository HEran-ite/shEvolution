# How the app fits together (team map)

Public name: **Daily Notes** · Internal: **Biruh-Enat**

```
┌──────────────────────┐     /api/*      ┌──────────────────────┐
│  apps/web  (React)   │ ───────────────►│  apps/api (Express)  │
│  pages + feature UI  │   Vite proxy    │  routes + AI + jobs  │
└──────────────────────┘   :5173→:8787   └──────────┬───────────┘
                                                    │
                         optional later             ▼
                                           ┌──────────────────────┐
                                           │ Supabase (Postgres)  │
                                           │ Auth · Storage · RLS │
                                           │ Owner: Melekte       │
                                           └──────────────────────┘
```

## Feature ↔ backend status

| Feature | Owner | Frontend | Backend | Supabase? |
|---------|-------|----------|---------|-----------|
| Assistant chat / TTS / Gmail | Heran | `/assistant` | `/api/chat`, `/tts`, `/oauth/google`, `/gmail/summary` | Not required for demo |
| **Exposure Chain** | **Yordi** | `/exposure` | `/api/exposure/*` + `/api/jobs/:id` | **No — in-memory** |
| Evidence vault | Zeni | `/evidence` | `/api/evidence/*`, custody | Planned (ciphertext in Storage) |
| Scan / takedown | shared | `/scan` | `/api/media/scan`, `/takedown` | Not required for demo |
| SOS / alerts | Hiwot | `/sos` | `/api/alert`, USSD | Planned (contacts) |
| Settings | Melekte | `/settings` | `/api/me` | **Yes — her lane** |

## Your Exposure path (integrated)

1. UI calls `POST /api/exposure/ingest` (consent + source + optional files/URL)  
2. UI calls `POST /api/exposure/analyze` → `{ jobId }`  
3. UI polls `GET /api/jobs/:id` until `done`  
4. Job result `chain` → cork-board pins via `mapChain.ts`  
5. Done / Not relevant → `PATCH /api/exposure/inferences/:id`  

- **Demo profile** → synthetic Selam chain (no Gemini required)  
- **Screenshots** (with `GEMINI_API_KEY`) → real vision analyze  
- If API fails → UI still shows local Selam board (pitch safety net)

## Env (local)

| File | Used by |
|------|---------|
| `apps/api/.env` | Express (Gemini, OpenAI, Supabase URL keys, …) |
| `apps/web/.env` | Vite (`VITE_*` only) |
| Root `.env` | Fallback for API |

Supabase URL/anon in env = **ready for Melekte**. Exposure does **not** write to Supabase yet.

## How to run both

```bash
npm run dev:api   # http://localhost:8787/api/health
npm run dev:web   # http://localhost:5173/exposure
```

Check health JSON for `exposure.routes`, `gemini`, `supabase.configured`.
