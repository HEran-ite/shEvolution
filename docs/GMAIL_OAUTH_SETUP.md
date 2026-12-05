# Real Gmail OAuth setup (Assistant daily update)

Demo inbox works without Google. For **live** Gmail (headers + snippets only):

## 1. Google Cloud Console

1. Open [Google Cloud Console](https://console.cloud.google.com/) → create/select a project.
2. **APIs & Services → Library** → enable **Gmail API**.
3. **APIs & Services → OAuth consent screen**
   - User type: **External**
   - App name: `SHEvolution`
   - Add scopes: `https://www.googleapis.com/auth/gmail.readonly`
   - **Publishing status: Testing**
   - **Test users**: add every Gmail address you will connect (required for sensitive scopes).
4. **Credentials → Create credentials → OAuth client ID**
   - Type: **Web application**
   - Authorized redirect URIs (must match env exactly):
     - Local: `http://localhost:8787/api/oauth/google/callback`
     - Render: `https://YOUR-API.onrender.com/api/oauth/google/callback`
   - Copy **Client ID** and **Client secret**.

## 2. API env (local `apps/api/.env` + Render)

```bash
GOOGLE_CLIENT_ID=....apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=....
GOOGLE_REDIRECT_URI=https://YOUR-API.onrender.com/api/oauth/google/callback
WEB_ORIGIN=https://shevolution-b9p9.vercel.app
PUBLIC_BASE_URL=https://YOUR-API.onrender.com
TOKEN_KMS_KEY=<64 hex chars — openssl rand -hex 32>
SUPABASE_SERVICE_ROLE_KEY=<from Supabase → Settings → API>  # persists tokens
```

Apply migration `supabase/migrations/20261205140000_oauth_tokens.sql` in the Supabase SQL editor.

## 3. Vercel

- `API_PROXY_TARGET=https://YOUR-API.onrender.com`
- Keep `VITE_API_BASE=/api`

OAuth **callback** must hit **Render** directly (listed in Google redirect URIs). Start uses `POST /api/oauth/google/begin` (Bearer) then redirects to Google.

## 4. App flow

1. Sign in to SHEvolution (Supabase Auth).
2. Assistant → consent → **Connect real Gmail**.
3. Google consent → return to `/assistant?gmail=1` → daily brief in chat.

## Privacy

- Scope is **gmail.readonly** only.
- API requests **metadata + snippet**, never message bodies.
- Max 50 messages per summary.
- Refresh tokens stored encrypted (`TOKEN_KMS_KEY`); never log plaintext.
