/**
 * Vercel serverless proxy → Render Express API.
 *
 * Set on Vercel (Production + Preview):
 *   API_PROXY_TARGET=https://YOUR-SERVICE.onrender.com
 * (no trailing /api — this function appends /api/…)
 *
 * Keeps the web app on relative `/api` so local Vite proxy still works.
 */

export const config = {
  runtime: 'edge',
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

export default async function handler(request: Request): Promise<Response> {
  const base = proxyTarget();
  if (!base) {
    return Response.json(
      {
        error: {
          code: 'API_NOT_CONFIGURED',
          message:
            'Set API_PROXY_TARGET on Vercel to your Render origin (e.g. https://your-service.onrender.com), then redeploy.',
          details: null,
        },
      },
      { status: 503 },
    );
  }

  const incoming = new URL(request.url);
  // /api/chat → chat ; /api/evidence/x → evidence/x
  const suffix = incoming.pathname.replace(/^\/api\/?/, '');
  const targetUrl = `${base}/api/${suffix}${incoming.search}`;

  const headers = new Headers(request.headers);
  headers.delete('host');
  headers.delete('connection');
  headers.delete('content-length');

  const init: RequestInit = {
    method: request.method,
    headers,
    redirect: 'manual',
  };

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    init.body = request.body;
    // @ts-expect-error duplex required for streaming body in undici/edge
    init.duplex = 'half';
  }

  try {
    const upstream = await fetch(targetUrl, init);
    const outHeaders = new Headers(upstream.headers);
    outHeaders.delete('content-encoding');
    outHeaders.delete('transfer-encoding');
    outHeaders.set('cache-control', 'no-store');

    return new Response(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: outHeaders,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Proxy failed';
    return Response.json(
      {
        error: {
          code: 'PROXY_ERROR',
          message: `Could not reach Render API (${base}): ${message}`,
          details: null,
        },
      },
      { status: 502 },
    );
  }
}
