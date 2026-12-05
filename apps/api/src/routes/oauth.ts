import { Router } from "express";
import { randomBytes } from "node:crypto";
import { config, googleOAuthConfigured } from "../config.js";
import type { AuthedRequest } from "../middleware/auth.js";
import { optionalAuth } from "../middleware/optionalAuth.js";
import {
  connectDemo,
  createPkcePair,
  exchangeCode,
  fetchGoogleAccountEmail,
  googleAuthUrl,
  revokeGoogleToken,
  saveOAuthTokens,
} from "../services/oauth/google.js";
import {
  clearGoogleToken,
  DEMO_USER,
  getGoogleTokenAsync,
  savePkce,
  takePkce,
} from "../services/oauth/token-store.js";

function b64url(buf: Buffer): string {
  return buf
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function userIdFrom(req: AuthedRequest): string {
  return req.user?.id || DEMO_USER;
}

export function oauthRouter(): Router {
  const router = Router();

  /** GET /api/oauth/google/status */
  router.get(
    "/oauth/google/status",
    optionalAuth,
    async (req: AuthedRequest, res) => {
      const userId = userIdFrom(req);
      const token = await getGoogleTokenAsync(userId);
      const configured = googleOAuthConfigured();
      res.json({
        configured,
        connected: Boolean(token),
        /** True when using synthetic inbox or OAuth is not wired yet. */
        demo: !configured || token?.mode === "demo",
        mode: token?.mode ?? null,
        email: token?.email ?? null,
        connectedAt: token?.connectedAt ?? null,
        requiresSignIn: configured && !req.user,
      });
    },
  );

  /**
   * POST /api/oauth/google/begin
   * Auth required when Google OAuth is configured — binds PKCE to her user id,
   * returns the Google authorize URL (browser navigation cannot send Bearer).
   */
  router.post(
    "/oauth/google/begin",
    optionalAuth,
    async (req: AuthedRequest, res) => {
      if (!googleOAuthConfigured()) {
        res.status(400).json({
          error: {
            code: "OAUTH_NOT_CONFIGURED",
            message:
              "Google OAuth is not configured. Use demo connect or add GOOGLE_CLIENT_ID/SECRET.",
            details: { demo: true },
          },
        });
        return;
      }
      if (!req.user?.id) {
        res.status(401).json({
          error: {
            code: "UNAUTHORIZED",
            message: "Sign in to SHEvolution before connecting real Gmail.",
            details: null,
          },
        });
        return;
      }
      const state = b64url(randomBytes(24));
      const { verifier, challenge } = createPkcePair();
      savePkce(state, verifier, req.user.id);
      res.json({
        url: googleAuthUrl(state, challenge),
        redirectUri: config.googleOAuth.redirectUri,
      });
    },
  );

  /**
   * GET /api/oauth/google/start
   * Legacy redirect start — only for signed-in cookie-less demos using DEMO_USER.
   * Prefer POST /begin with Bearer for real accounts.
   */
  router.get("/oauth/google/start", optionalAuth, (req: AuthedRequest, res) => {
    if (!googleOAuthConfigured()) {
      res.status(400).json({
        error: {
          code: "OAUTH_NOT_CONFIGURED",
          message:
            "Google OAuth is not configured. Use demo connect instead.",
          details: { demo: true },
        },
      });
      return;
    }
    const state = b64url(randomBytes(24));
    const { verifier, challenge } = createPkcePair();
    savePkce(state, verifier, userIdFrom(req));
    res.redirect(googleAuthUrl(state, challenge));
  });

  /** POST /api/oauth/google/demo — consent-based demo connect (no Google). */
  router.post(
    "/oauth/google/demo",
    optionalAuth,
    async (req: AuthedRequest, res) => {
      const userId = userIdFrom(req);
      connectDemo(userId);
      const token = await getGoogleTokenAsync(userId);
      res.json({
        connected: true,
        mode: "demo",
        connectedAt: token?.connectedAt,
      });
    },
  );

  /** GET /api/oauth/google/callback */
  router.get("/oauth/google/callback", async (req, res) => {
    const web = config.webOrigin.replace(/\/$/, "");
    const fail = (msg: string) => {
      res.redirect(
        `${web}/assistant?gmail=error&reason=${encodeURIComponent(msg)}`,
      );
    };
    try {
      const err = req.query.error ? String(req.query.error) : "";
      if (err) {
        fail(err);
        return;
      }
      const code = req.query.code ? String(req.query.code) : "";
      const state = req.query.state ? String(req.query.state) : "";
      if (!code || !state) {
        fail("missing_code");
        return;
      }
      const pending = takePkce(state);
      if (!pending) {
        fail("invalid_state");
        return;
      }
      const tokens = await exchangeCode(code, pending.codeVerifier);
      const email = await fetchGoogleAccountEmail(tokens.access_token);
      await saveOAuthTokens(tokens, { userId: pending.userId, email });
      res.redirect(`${web}/assistant?gmail=1`);
    } catch (e) {
      fail(e instanceof Error ? e.message : "oauth_failed");
    }
  });

  /** DELETE /api/oauth/google */
  router.delete(
    "/oauth/google",
    optionalAuth,
    async (req: AuthedRequest, res) => {
      const userId = userIdFrom(req);
      await revokeGoogleToken(userId);
      clearGoogleToken(userId);
      res.status(204).end();
    },
  );

  return router;
}
