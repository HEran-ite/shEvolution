# F2 — Court-Presentable Data (Evidence Vault)

**Owner:** Zeni  
**Route:** `/evidence`  
**SRS:** FE-11, FE-12 · BE-V1, BE-V2 · `/api/evidence*`, `/api/custody*`

## Selam story — Stage 2

Threatening messages / blackmail → she preserves items → hashed, timestamped, chained → evidence PDF for a lawyer.

## Client crypto (FE-11) — do not reinvent

1. SHA-256 of plaintext via `crypto.subtle.digest`
2. Derive key: PBKDF2-SHA256, **600_000** iterations, from vault passphrase + random 16-byte salt
3. Encrypt: AES-256-GCM, random 12-byte IV
4. Upload ciphertext + `sha256` + `deviceTime` + `mime` + `source` + salt/iv metadata
5. Show `{ id, sha256, chainHash, receivedAt }`

Passphrase never leaves the browser.

## PDF pack (FE-12)

- Select items → decrypt locally → `pdf-lib` + embedded Noto Sans Ethiopic
- Cover, AI summary she approved, index table (#, filename, type, device time, server time, SHA-256, chain hash, custody log)
- Preview via pdf.js → download
- **Plaintext never leaves the browser in this flow**

## Server

- Store only ciphertext in `vault`
- Append custody entry in one transaction with hash chain
- `GET /api/custody/verify` recomputes chain

## AI summary (P4)

`POST /api/evidence/summary` with metadata + her notes only — counsel-grade pack: purpose, methodology (SHA-256 + AES-GCM + custody chain), factual narrative, chronology, EX-00N exhibit schedule, integrity + authentication notes (Proc. 958/2016 Arts. 33–34 when retrieved), cited provisions with relevance, limitations, EWLA disclaimer. Neutral / no guilt conclusions. PDF (`vault-pdf.ts`) renders the full schedule for lawyer handoff.
