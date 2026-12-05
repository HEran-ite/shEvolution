import { Router } from "express";
import multer from "multer";
import type { AuthedRequest } from "../middleware/auth.js";
import { optionalAuth } from "../middleware/optionalAuth.js";
import type { LLMProvider } from "../services/ai/provider.js";
import { P4_EVIDENCE_SUMMARY } from "../services/ai/prompts.js";
import { evidenceSummarySchema } from "../services/ai/schemas.js";
import {
  addEvidenceItem,
  deleteEvidenceItem,
  getEvidence,
  getEvidenceBlobPayload,
  listCustody,
  listEvidence,
  markExported,
  persistenceModeFor,
  persistenceReasonFor,
  publicEvidenceMeta,
} from "../services/evidence/store.js";
import { buildFallbackEvidenceSummary } from "../services/evidence/summaryFallback.js";
import { formatLawContext, retrieveLaw } from "../services/rag/retrieve.js";

const upload = multer({
  storage: multer.memoryStorage(),
  /** Align with FE vault limits (audio/video up to 100 MB). */
  limits: { fileSize: 110 * 1024 * 1024 },
});

function sendError(
  res: { status: (n: number) => { json: (b: unknown) => void } },
  status: number,
  code: string,
  message: string,
  details: unknown = null,
) {
  res.status(status).json({ error: { code, message, details } });
}

/**
 * Resolve vault owner:
 * - Signed-in UUID → durable Supabase vault when service role is set
 * - Anonymous → shared in-memory demo vault (files vanish on API restart)
 *
 * Never block the Evidence UI for missing login; persistence banner + Account
 * push her toward sign-in for durable storage.
 */
function resolveVaultUser(req: AuthedRequest): { userId: string } {
  if (req.user?.id) return { userId: req.user.id };
  return { userId: "demo-user" };
}

/**
 * F2 Court-presentable evidence:
 * - Client encrypts (AES-GCM) + hashes (SHA-256)
 * - Server stores ciphertext only + custody chain
 * - Pack PDF is built in the browser after local decrypt
 */
export function evidenceRouter(llm: LLMProvider): Router {
  const router = Router();
  router.use(optionalAuth);

  /** POST /api/evidence — ciphertext + sha256 + salt/iv (never passphrase) */
  router.post("/evidence", upload.single("ciphertext"), async (req, res) => {
    try {
      const who = resolveVaultUser(req as AuthedRequest);

      const consent = String(req.body?.consent || "").toLowerCase();
      if (consent !== "true" && consent !== "1" && consent !== "yes") {
        sendError(
          res,
          400,
          "CONSENT_REQUIRED",
          "Consent is required before evidence upload",
        );
        return;
      }

      const sha256 = String(req.body?.sha256 || "");
      const mime = String(req.body?.mime || "application/octet-stream");
      const sizeBytes = Number(req.body?.sizeBytes || req.file?.size || 0);
      const saltB64 = String(req.body?.salt || "");
      const ivB64 = String(req.body?.iv || "");
      const fileName = String(req.body?.fileName || "evidence.bin");
      const source = String(req.body?.source || "screenshot") as
        | "upload"
        | "screenshot"
        | "recording"
        | "export";
      const deviceTime = req.body?.deviceTime
        ? String(req.body.deviceTime)
        : undefined;

      let ciphertextB64 = String(req.body?.ciphertextB64 || "");
      if (req.file?.buffer) {
        ciphertextB64 = req.file.buffer.toString("base64");
      }
      if (!ciphertextB64) {
        sendError(res, 400, "VALIDATION", "ciphertext required");
        return;
      }

      const { item, custody, persistence } = await addEvidenceItem({
        userId: who.userId,
        sha256,
        mime,
        sizeBytes,
        saltB64,
        ivB64,
        ciphertextB64,
        fileName,
        source,
        deviceTime,
      });

      res.status(201).json({
        id: item.id,
        sha256: item.sha256,
        chainHash: custody.entryHash,
        receivedAt: item.receivedAt,
        custody,
        persistence,
      });
    } catch (err) {
      sendError(
        res,
        400,
        "VALIDATION",
        err instanceof Error ? err.message : "upload failed",
      );
    }
  });

  /** GET /api/evidence — metadata only */
  router.get("/evidence", async (req, res) => {
    try {
      const who = resolveVaultUser(req as AuthedRequest);
      const items = await listEvidence(who.userId);
      res.json({
        items,
        persistence: persistenceModeFor(who.userId),
        persistenceReason: persistenceReasonFor(who.userId),
        signedIn: who.userId !== "demo-user",
      });
    } catch (err) {
      sendError(
        res,
        500,
        "INTERNAL",
        err instanceof Error ? err.message : "Failed to list evidence",
      );
    }
  });

  /** GET /api/evidence/:id/blob — ciphertext or short-lived signed URL */
  router.get("/evidence/:id/blob", async (req, res) => {
    try {
      const who = resolveVaultUser(req as AuthedRequest);
      const payload = await getEvidenceBlobPayload(
        String(req.params.id),
        who.userId,
      );
      if (!payload) {
        sendError(res, 404, "NOT_FOUND", "Evidence item not found");
        return;
      }
      res.json(payload);
    } catch (err) {
      sendError(
        res,
        500,
        "INTERNAL",
        err instanceof Error ? err.message : "Failed to load blob",
      );
    }
  });

  /** DELETE /api/evidence/:id — remove ciphertext; custody keeps a deleted entry */
  router.delete("/evidence/:id", async (req, res) => {
    try {
      const who = resolveVaultUser(req as AuthedRequest);
      const result = await deleteEvidenceItem(
        String(req.params.id),
        who.userId,
      );
      if (!result) {
        sendError(res, 404, "NOT_FOUND", "Evidence item not found");
        return;
      }
      res.json({ id: result.id, custody: result.custody });
    } catch (err) {
      sendError(
        res,
        500,
        "INTERNAL",
        err instanceof Error ? err.message : "Failed to delete evidence",
      );
    }
  });

  router.get("/custody", async (req, res) => {
    try {
      const who = resolveVaultUser(req as AuthedRequest);
      const evidenceId = req.query.evidenceId
        ? String(req.query.evidenceId)
        : undefined;
      res.json({ entries: await listCustody(who.userId, evidenceId) });
    } catch (err) {
      sendError(
        res,
        500,
        "INTERNAL",
        err instanceof Error ? err.message : "Failed to list custody",
      );
    }
  });

  router.get("/custody/verify", async (req, res) => {
    try {
      const who = resolveVaultUser(req as AuthedRequest);
      if (!shouldUseVerify(who.userId)) {
        res.json({
          mode: "memory",
          ok: true,
          note: "In-memory demo chain — sign in for durable verify.",
        });
        return;
      }
      const { supabaseAdmin } = await import("../db/admin.js");
      if (!supabaseAdmin) {
        sendError(res, 503, "STORAGE_NOT_CONFIGURED", "Vault not configured");
        return;
      }
      const { data, error } = await supabaseAdmin.rpc("verify_custody_chain", {
        p_user_id: who.userId,
      });
      if (error) {
        sendError(res, 500, "INTERNAL", error.message);
        return;
      }
      const rows = Array.isArray(data) ? data : [];
      const broken = rows.find((r) => r.ok === false);
      res.json({
        mode: "supabase",
        ok: !broken,
        rows,
      });
    } catch (err) {
      sendError(
        res,
        500,
        "INTERNAL",
        err instanceof Error ? err.message : "Verify failed",
      );
    }
  });

  router.post("/evidence/exported", async (req, res) => {
    try {
      const who = resolveVaultUser(req as AuthedRequest);
      const itemIds: string[] = Array.isArray(req.body?.itemIds)
        ? req.body.itemIds.map(String)
        : [];
      const entries = await markExported(itemIds, who.userId);
      res.json({ entries });
    } catch (err) {
      sendError(
        res,
        500,
        "INTERNAL",
        err instanceof Error ? err.message : "Export mark failed",
      );
    }
  });

  /** POST /api/evidence/summary — AI summary from metadata + approved notes only */
  router.post("/evidence/summary", async (req, res) => {
    const who = resolveVaultUser(req as AuthedRequest);

    const itemIds: string[] = Array.isArray(req.body?.itemIds)
      ? req.body.itemIds.map(String)
      : [];
    const userNotes = String(req.body?.userNotes || "");
    const metadataFromBody = Array.isArray(req.body?.metadata)
      ? req.body.metadata
      : null;

    let metadata = metadataFromBody;
    if (!metadata) {
      const loaded = await Promise.all(
        itemIds.map((id) => getEvidence(id, who.userId)),
      );
      metadata = loaded
        .filter(Boolean)
        .map((i) => publicEvidenceMeta(i!));
    }

    // Always have a pack-ready response even if Gemini / RAG is down (FE-12).
    const fallback = buildFallbackEvidenceSummary(metadata, userNotes);

    try {
      const chunks = await retrieveLaw(
        llm,
        `${userNotes} electronic evidence authentication admissibility intimidation threat computer crime SHA-256 custody`,
        8,
        0.08,
      );

      const summary = (await llm.structured(
        [
          {
            role: "user",
            content: JSON.stringify({
              task: "Prepare a professional court-oriented digital evidence pack summary JSON.",
              itemIds,
              user_approved_notes: userNotes || "(none provided)",
              item_metadata: metadata,
              law_chunks: formatLawContext(chunks),
              exhibit_id_rule:
                "Assign EX-001… in the same order as item_metadata.",
              produced_at_utc: new Date().toISOString(),
            }),
          },
        ],
        evidenceSummarySchema as unknown as Record<string, unknown>,
        { system: P4_EVIDENCE_SUMMARY, temperature: 0.15 },
      )) as Record<string, unknown>;

      const narrative = String(
        summary.factual_narrative || summary.incident_summary || "",
      );
      if (narrative) {
        summary.factual_narrative = narrative;
        summary.incident_summary = narrative;
      }
      if (!Array.isArray(summary.exhibit_schedule) || !summary.exhibit_schedule.length) {
        summary.exhibit_schedule = fallback.exhibit_schedule;
      }
      if (!Array.isArray(summary.chronology) || !summary.chronology.length) {
        summary.chronology = fallback.chronology;
      }
      summary.summary_source = "llm";

      res.json(summary);
    } catch (err) {
      console.warn(
        "[evidence/summary] LLM unavailable; returning metadata fallback:",
        err instanceof Error ? err.message : err,
      );
      res.json(fallback);
    }
  });

  return router;
}

function shouldUseVerify(userId: string): boolean {
  return persistenceModeFor(userId) === "supabase";
}
