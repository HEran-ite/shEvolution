/**
 * Vercel Node handler for `/api/*`.
 *
 * 1) If `API_PROXY_TARGET` is set → proxy to Render (or any Express host).
 * 2) Else → run the Express app in this function (needs GEMINI_* on Vercel).
 */
import type { VercelRequest, VercelResponse } from '@vercel/node';
// Static import so Vercel bundles the Express app into this function.
import { createApp } from '../apps/api/src/app.js';

export const config = {
  maxDuration: 60,
};

function proxyTarget(): string | null {
  const raw = (
    process.env.API_PROXY_TARGET ||
    process.env.RENDER_API_ORIGIN ||
    ''
  ).trim();
  if (!raw || raw === '/api') return null;
  return raw.replace(/\/$/, '').replace(/\/api$/i, '');
}

async function proxyToRender(
  req: VercelRequest,
  res: VercelResponse,
  base: string,
): Promise<void> {
  const incomingPath = req.url || '/api';
  const pathWithQuery = incomingPath.startsWith('/api')
    ? incomingPath
    : `/api${incomingPath.startsWith('/') ? '' : '/'}${incomingPath}`;
  const targetUrl = `${base}${pathWithQuery}`;

  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (value == null) continue;
    const lower = key.toLowerCase();
    if (
      lower === 'host' ||
      lower === 'connection' ||
      lower === 'content-length'
    ) {
      continue;
    }
    if (Array.isArray(value)) headers.set(key, value.join(','));
    else headers.set(key, value);
  }

  const method = (req.method || 'GET').toUpperCase();
  const init: RequestInit = { method, headers, redirect: 'manual' };

  if (method !== 'GET' && method !== 'HEAD') {
    if (req.body == null) {
      init.body = undefined;
    } else if (Buffer.isBuffer(req.body)) {
      init.body = req.body;
    } else if (typeof req.body === 'string') {
      init.body = req.body;
    } else {
      init.body = JSON.stringify(req.body);
      if (!headers.has('content-type')) {
        headers.set('content-type', 'application/json');
      }
    }
  }

  try {
    const upstream = await fetch(targetUrl, init);
    res.status(upstream.status);
    upstream.headers.forEach((v, k) => {
      const lower = k.toLowerCase();
      if (
        lower === 'content-encoding' ||
        lower === 'transfer-encoding' ||
        lower === 'content-length'
      ) {
        return;
      }
      res.setHeader(k, v);
    });
    res.setHeader('cache-control', 'no-store');
    const buf = Buffer.from(await upstream.arrayBuffer());
    res.send(buf);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Proxy failed';
    res.status(502).json({
      error: {
        code: 'PROXY_ERROR',
        message: `Could not reach API (${base}): ${message}`,
        details: null,
      },
    });
  }
}

const expressApp = createApp();

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const base = proxyTarget();
  if (base) {
    await proxyToRender(req, res, base);
    return;
  }

  try {
    expressApp(req as never, res as never);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'API failed';
    if (!res.headersSent) {
      res.status(500).json({
        error: {
          code: 'INTERNAL',
          message,
          details: {
            hint:
              'Set API_PROXY_TARGET to a live Render origin, or set GEMINI_API_KEY on Vercel for in-function API.',
          },
        },
      });
    }
  }
}
