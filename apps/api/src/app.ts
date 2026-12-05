/**
 * Express app factory — used by local `index.ts` and Vercel `api/[...path].ts`.
 */
import cors from "cors";
import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  config,
  geminiReady,
  googleOAuthConfigured,
  moderationReady,
  supabaseConfigured,
} from "./config.js";
import { createGeminiProvider } from "./services/ai/gemini.js";
import { setLLMProvider } from "./services/ai/provider.js";
import { moderationProviderStatus } from "./services/moderation/index.js";
import { chatRouter } from "./routes/chat.js";
import { evidenceRouter } from "./routes/evidence.js";
import { exposureRouter } from "./routes/exposure.js";
import { gmailRouter } from "./routes/gmail.js";
import { jobsRouter } from "./routes/jobs.js";
import { mediaRouter } from "./routes/media.js";
import { nciiRouter } from "./routes/ncii.js";
import { oauthRouter } from "./routes/oauth.js";
import { privacyRouter } from "./routes/privacy.js";
import { takedownRouter } from "./routes/takedown.js";
import { ttsRouter } from "./routes/tts.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(__dirname, "../public");

let cached: express.Express | null = null;

export function createApp(): express.Express {
  if (cached) return cached;

  const app = express();
  const llm = createGeminiProvider();
  setLLMProvider(llm);

  app.use(cors({ origin: true, credentials: true }));
  app.use(express.json({ limit: "2mb" }));
  app.use(express.static(publicDir));

  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      ts: new Date().toISOString(),
      demoMode: config.demoMode,
      host: process.env.VERCEL ? "vercel" : "node",
      gemini: {
        ready: geminiReady(),
        model: config.gemini.model,
        keyConfigured: Boolean(config.gemini.apiKey),
        tier: "free",
      },
      moderation: {
        ready: moderationReady(),
        ...moderationProviderStatus(),
      },
      supabase: {
        configured: supabaseConfigured(),
        urlSet: Boolean(config.supabase.url),
        usedByExposure: false,
      },
      exposure: {
        routes: [
          "POST /api/exposure/ingest",
          "POST /api/exposure/analyze",
          "GET /api/exposure/chains/:batchId",
          "PATCH /api/exposure/inferences/:id",
          "GET /api/jobs/:id",
        ],
        storage: "memory",
        demoProfile: "selam_synthetic",
      },
      stopNcii: {
        mode: "hash_on_device_handoff",
        url: "https://stopncii.org/",
        ui: "/ncii/",
      },
      gmailOAuth: googleOAuthConfigured(),
    });
  });

  app.get("/", (_req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.type("html").send(`<!doctype html>
<html lang="en"><head><meta charset="utf-8"/><title>SHEvolution API</title></head>
<body style="font-family:system-ui;padding:2rem;max-width:36rem">
  <h1>SHEvolution API</h1>
  <p>Backend is running. Use the web app for the UI.</p>
  <ul>
    <li><a href="/api/health">/api/health</a></li>
    <li><a href="/ncii/">/ncii/</a> (StopNCII handoff)</li>
    <li><a href="/notes/">/notes/</a> (decoy notes)</li>
  </ul>
</body></html>`);
  });

  app.get("/assistant", (_req, res) => {
    res.redirect(302, "/");
  });

  app.get(["/ncii", "/scan"], (_req, res) => {
    res.sendFile(path.join(publicDir, "ncii", "index.html"));
  });

  app.get("/notes", (_req, res) => {
    res.sendFile(path.join(publicDir, "notes", "index.html"));
  });

  app.use("/api", chatRouter(llm));
  app.use("/api", ttsRouter());
  app.use("/api", oauthRouter());
  app.use("/api", gmailRouter(llm));
  app.use("/api", exposureRouter(llm));
  app.use("/api", evidenceRouter(llm));
  app.use("/api", mediaRouter());
  app.use("/api", nciiRouter());
  app.use("/api", takedownRouter());
  app.use("/api", jobsRouter());
  app.use("/api", privacyRouter);

  app.use(
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction,
    ) => {
      console.error(err);
      const message = err instanceof Error ? err.message : "Something went wrong";
      res.status(500).json({
        error: {
          code: "INTERNAL",
          message,
          details: null,
        },
      });
    },
  );

  cached = app;
  return app;
}
