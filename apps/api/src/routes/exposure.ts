import { Router } from "express";
import multer from "multer";
import { config } from "../config.js";
import type { LLMProvider } from "../services/ai/provider.js";
import { P3_EXPOSURE_CHAIN } from "../services/ai/prompts.js";
import {
  exposureChainSchema,
  type ExposureChain,
} from "../services/ai/schemas.js";
import { SELAM_DEMO_CHAIN } from "../services/exposure/selamDemo.js";
import { createJob, updateJob } from "../services/jobs/store.js";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 30 },
});

type Batch = {
  batchId: string;
  expiresAt: string;
  source: string;
  images: Array<{ mimeType: string; data: Buffer; name: string }>;
  notes?: string;
  postUrl?: string;
};

type StoredChain = {
  batchId: string;
  chain: ExposureChain;
  expiresAt: string;
  inferenceStatus: Record<string, "open" | "fixed" | "dismissed">;
};

const batches = new Map<string, Batch>();
const chains = new Map<string, StoredChain>();

const HOUR_MS = 3600 * 1000;

/** Drop expired batches/chains (24h default). */
function purgeExpired(): void {
  const now = Date.now();
  for (const [id, batch] of batches) {
    if (Date.parse(batch.expiresAt) <= now) {
      batches.delete(id);
      chains.delete(id);
    }
  }
  for (const [id, chain] of chains) {
    if (Date.parse(chain.expiresAt) <= now) {
      chains.delete(id);
      batches.delete(id);
    }
  }
}

// Hourly cleanup (also runs on each request via purgeExpired)
setInterval(purgeExpired, HOUR_MS).unref?.();

function storeChain(
  batchId: string,
  chain: ExposureChain,
  expiresAt: string,
): StoredChain {
  const inferenceStatus: StoredChain["inferenceStatus"] = {};
  for (const inf of chain.inferences) {
    inferenceStatus[inf.id] = "open";
  }
  const row = { batchId, chain, expiresAt, inferenceStatus };
  chains.set(batchId, row);
  return row;
}

function getLiveBatch(batchId: string): Batch | undefined {
  purgeExpired();
  const batch = batches.get(batchId);
  if (!batch) return undefined;
  if (Date.parse(batch.expiresAt) <= Date.now()) {
    batches.delete(batchId);
    chains.delete(batchId);
    return undefined;
  }
  return batch;
}

function getLiveChain(batchId: string): StoredChain | undefined {
  purgeExpired();
  const stored = chains.get(batchId);
  if (!stored) return undefined;
  if (Date.parse(stored.expiresAt) <= Date.now()) {
    chains.delete(batchId);
    batches.delete(batchId);
    return undefined;
  }
  return stored;
}

export function exposureRouter(llm: LLMProvider): Router {
  const router = Router();

  router.post(
    "/exposure/ingest",
    upload.fields([
      { name: "screenshots", maxCount: 30 },
      { name: "export", maxCount: 1 },
    ]),
    (req, res) => {
      purgeExpired();
      const consent =
        req.body?.consent === "true" || req.body?.consent === true;
      if (!consent) {
        res.status(400).json({
          error: {
            code: "CONSENT_REQUIRED",
            message: "Consent checkbox required before upload",
            details: null,
          },
        });
        return;
      }

      const source = String(req.body?.source || "demo");

      // Anti-stalking: only owner export + demo unless flag enabled
      if (
        (source === "url" || source === "screenshots") &&
        !config.enableUnverifiedSources
      ) {
        res.status(403).json({
          error: {
            code: "FORBIDDEN",
            message:
              "For your safety we only analyse your own account export or the Demo profile. Public URLs and screenshots of others are disabled.",
            details: { source, enableUnverifiedSources: false },
          },
        });
        return;
      }

      if (source !== "demo" && source !== "export" && source !== "url" && source !== "screenshots") {
        res.status(400).json({
          error: {
            code: "VALIDATION",
            message: 'source must be "demo" or "export"',
            details: null,
          },
        });
        return;
      }

      if (!config.enableUnverifiedSources && source !== "demo" && source !== "export") {
        res.status(403).json({
          error: {
            code: "FORBIDDEN",
            message: "Only Demo profile and Social export are allowed.",
            details: null,
          },
        });
        return;
      }

      type Uploaded = {
        mimetype: string;
        buffer: Buffer;
        originalname: string;
      };
      const filesMap = req.files as Record<string, Uploaded[]> | undefined;
      const shotFiles = filesMap?.screenshots ?? [];
      const exportFiles = filesMap?.export ?? [];
      const allFiles = [...shotFiles, ...exportFiles];

      if (source === "export" && exportFiles.length === 0 && allFiles.length === 0) {
        res.status(400).json({
          error: {
            code: "VALIDATION",
            message: "Upload your official social export ZIP (Download your information).",
            details: null,
          },
        });
        return;
      }

      if (
        config.enableUnverifiedSources &&
        source === "screenshots" &&
        shotFiles.length === 0
      ) {
        res.status(400).json({
          error: {
            code: "VALIDATION",
            message: "Add at least one screenshot",
            details: null,
          },
        });
        return;
      }

      if (
        config.enableUnverifiedSources &&
        source === "url" &&
        !req.body?.postUrl
      ) {
        res.status(400).json({
          error: {
            code: "VALIDATION",
            message: "postUrl required",
            details: null,
          },
        });
        return;
      }

      const batchId = `batch_${Date.now().toString(36)}`;
      const expiresAt = new Date(Date.now() + 24 * HOUR_MS).toISOString();
      batches.set(batchId, {
        batchId,
        expiresAt,
        source,
        notes: req.body?.notes ? String(req.body.notes) : undefined,
        postUrl: req.body?.postUrl ? String(req.body.postUrl) : undefined,
        images: allFiles.map((f) => ({
          mimeType: f.mimetype,
          data: f.buffer,
          name: f.originalname,
        })),
      });
      res.json({ batchId, expiresAt, source });
    },
  );

  router.post("/exposure/analyze", async (req, res) => {
    const batchId = String(req.body?.batchId || "");
    const batch = getLiveBatch(batchId);
    if (!batch) {
      res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Unknown or expired batchId (results auto-delete after 24 hours)",
          details: null,
        },
      });
      return;
    }
    const job = createJob("exposure_analyze");

    void (async () => {
      updateJob(job.id, { status: "running" });
      try {
        let chain: ExposureChain;

        if (batch.source === "demo") {
          chain = SELAM_DEMO_CHAIN;
        } else {
          chain = await llm.structured<ExposureChain>(
            [
              {
                role: "user",
                content: [
                  "Analyze this account owner's social export / selected own posts for Exposure Chain risk patterns.",
                  batch.notes ? `User notes: ${batch.notes}` : "",
                  config.enableUnverifiedSources && batch.postUrl
                    ? `Post URL: ${batch.postUrl}`
                    : "",
                  `Source: ${batch.source}`,
                  `Image count: ${batch.images.length}`,
                  "Return fragments + inferences. Use general risk-pattern language only — no exact addresses, times, or venue names.",
                ]
                  .filter(Boolean)
                  .join("\n"),
              },
            ],
            exposureChainSchema as unknown as Record<string, unknown>,
            {
              system: P3_EXPOSURE_CHAIN,
              images: batch.images.slice(0, 8).map((img) => ({
                mimeType: img.mimeType,
                data: img.data,
              })),
            },
          );
        }

        const stored = storeChain(batchId, chain, batch.expiresAt);
        updateJob(job.id, {
          status: "done",
          resultId: batchId,
          result: {
            batchId,
            expiresAt: batch.expiresAt,
            chain: stored.chain,
            inferenceStatus: stored.inferenceStatus,
          },
        });
      } catch (err) {
        const stored = storeChain(batchId, SELAM_DEMO_CHAIN, batch.expiresAt);
        updateJob(job.id, {
          status: "done",
          resultId: batchId,
          result: {
            batchId,
            expiresAt: batch.expiresAt,
            chain: stored.chain,
            inferenceStatus: stored.inferenceStatus,
            fallback: true,
            warning:
              err instanceof Error ? err.message : "analyze failed — demo chain used",
          },
        });
      }
    })();

    res.status(202).json({ jobId: job.id });
  });

  router.get("/exposure/chains/:batchId", (req, res) => {
    const batchId = req.params.batchId;
    const stored = getLiveChain(batchId);
    if (!stored) {
      res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "No chain for this batch — expired or not ready (24h auto-delete)",
          details: null,
        },
      });
      return;
    }
    res.json({
      batchId,
      expiresAt: stored.expiresAt,
      chain: stored.chain,
      inferenceStatus: stored.inferenceStatus,
    });
  });

  router.patch("/exposure/inferences/:id", (req, res) => {
    const id = req.params.id;
    const batchId = String(req.body?.batchId || "");
    const status = req.body?.status as "fixed" | "dismissed" | undefined;
    if (status !== "fixed" && status !== "dismissed") {
      res.status(400).json({
        error: {
          code: "VALIDATION",
          message: 'status must be "fixed" or "dismissed"',
          details: null,
        },
      });
      return;
    }
    const stored = getLiveChain(batchId);
    if (!stored) {
      res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Unknown or expired batchId",
          details: null,
        },
      });
      return;
    }
    if (!stored.chain.inferences.some((i) => i.id === id)) {
      res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Unknown inference id",
          details: null,
        },
      });
      return;
    }
    stored.inferenceStatus[id] = status;
    res.json({
      id,
      status,
      batchId,
      inferenceStatus: stored.inferenceStatus,
    });
  });

  return router;
}
