import { Router } from "express";
import multer from "multer";
import type { LLMProvider } from "../services/ai/provider.js";
import { P4_EVIDENCE_SUMMARY } from "../services/ai/prompts.js";
import { evidenceSummarySchema } from "../services/ai/schemas.js";
import {
  addEvidenceItem,
  getEvidence,
  listCustody,
  listEvidence,
  markExported,
  publicEvidenceMeta,
} from "../services/evidence/store.js";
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
 * F2 Court-presentable evidence:
 * - Client encrypts (AES-GCM) + hashes (SHA-256)
 * - Server stores ciphertext only + custody chain
 * - Pack PDF is built in the browser after local decrypt
 */
export function evidenceRouter(llm: LLMProvider): Router {
  const router = Router();

  /** POST /api/evidence — ciphertext + sha256 + salt/iv (never passphrase) */
  router.post("/evidence", upload.single("ciphertext"), (req, res) => {
    try {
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

      const { item, custody } = addEvidenceItem({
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
  router.get("/evidence", (_req, res) => {
    res.json({ items: listEvidence() });
  });

  /** GET /api/evidence/:id/blob — ciphertext + salt/iv for local decrypt */
  router.get("/evidence/:id/blob", (req, res) => {
    const item = getEvidence(req.params.id);
    if (!item) {
      sendError(res, 404, "NOT_FOUND", "Evidence item not found");
      return;
    }
    res.json({
      id: item.id,
      sha256: item.sha256,
      mime: item.mime,
      fileName: item.fileName,
      sizeBytes: item.sizeBytes,
      deviceTime: item.deviceTime,
      receivedAt: item.receivedAt,
      salt: item.saltB64,
      iv: item.ivB64,
      ciphertextB64: item.ciphertextB64,
    });
  });

  router.get("/custody", (req, res) => {
    const evidenceId = req.query.evidenceId
      ? String(req.query.evidenceId)
      : undefined;
    res.json({ entries: listCustody("demo-user", evidenceId) });
  });

  router.post("/evidence/exported", (req, res) => {
    const itemIds: string[] = Array.isArray(req.body?.itemIds)
      ? req.body.itemIds.map(String)
      : [];
    const entries = markExported(itemIds);
    res.json({ entries });
  });

  /** POST /api/evidence/summary — AI summary from metadata + approved notes only */
  router.post("/evidence/summary", async (req, res) => {
    try {
      const itemIds: string[] = Array.isArray(req.body?.itemIds)
        ? req.body.itemIds.map(String)
        : [];
      const userNotes = String(req.body?.userNotes || "");
      const metadata =
        req.body?.metadata ??
        itemIds
          .map((id) => getEvidence(id))
          .filter(Boolean)
          .map((i) => publicEvidenceMeta(i!));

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

      // Compat: keep incident_summary synchronized with factual_narrative
      const narrative = String(
        summary.factual_narrative || summary.incident_summary || "",
      );
      if (narrative) {
        summary.factual_narrative = narrative;
        summary.incident_summary = narrative;
      }

      res.json(summary);
    } catch (err) {
      sendError(
        res,
        500,
        "INTERNAL",
        err instanceof Error ? err.message : "summary failed",
      );
    }
  });

  return router;
}
