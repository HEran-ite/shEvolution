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
  inferenceStatus: Record<string, "open" | "fixed" | "dismissed">;
};

const batches = new Map<string, Batch>();
const chains = new Map<string, StoredChain>();

function storeChain(batchId: string, chain: ExposureChain): StoredChain {
  const inferenceStatus: StoredChain["inferenceStatus"] = {};
  for (const inf of chain.inferences) {
    inferenceStatus[inf.id] = "open";
  }
  const row = { batchId, chain, inferenceStatus };
  chains.set(batchId, row);
  return row;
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

      const source = String(req.body?.source || "screenshots");
      type Uploaded = {
        mimetype: string;
        buffer: Buffer;
        originalname: string;
      };
      const filesMap = req.files as Record<string, Uploaded[]> | undefined;
      const shotFiles = filesMap?.screenshots ?? [];
      const exportFiles = filesMap?.export ?? [];
      const allFiles = [...shotFiles, ...exportFiles];

      if (
        source !== "demo" &&
        source !== "url" &&
        allFiles.length === 0 &&
        !req.body?.postUrl
      ) {
        res.status(400).json({
          error: {
            code: "VALIDATION",
            message: "Add screenshots, an export file, a URL, or use Demo profile",
            details: null,
          },
        });
        return;
      }

      const batchId = `batch_${Date.now().toString(36)}`;
      const expiresAt = new Date(Date.now() + 24 * 3600 * 1000).toISOString();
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
    const batch = batches.get(batchId);
    if (!batch) {
      res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Unknown batchId",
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

        // Demo profile → synthetic Selam chain (pitch-ready, no model required)
        if (
          batch.source === "demo" ||
          (config.demoMode && batch.images.length === 0 && !batch.postUrl)
        ) {
          chain = SELAM_DEMO_CHAIN;
        } else {
          chain = await llm.structured<ExposureChain>(
            [
              {
                role: "user",
                content: [
                  "Analyze these social posts / screenshots for Exposure Chain risks.",
                  batch.notes ? `User notes: ${batch.notes}` : "",
                  batch.postUrl ? `Public post URL: ${batch.postUrl}` : "",
                  `Source: ${batch.source}`,
                  `Image count: ${batch.images.length}`,
                  "Return fragments + inferences matching the schema. Synthetic/demo-safe only.",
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

        const stored = storeChain(batchId, chain);
        updateJob(job.id, {
          status: "done",
          resultId: batchId,
          result: {
            batchId,
            chain: stored.chain,
            inferenceStatus: stored.inferenceStatus,
          },
        });
      } catch (err) {
        // Soft fallback so the pitch board still works if the model fails
        const stored = storeChain(batchId, SELAM_DEMO_CHAIN);
        updateJob(job.id, {
          status: "done",
          resultId: batchId,
          result: {
            batchId,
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
    const stored = chains.get(batchId);
    if (!stored) {
      res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "No chain for this batch yet — poll the analyze job",
          details: null,
        },
      });
      return;
    }
    res.json({
      batchId,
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
    const stored = chains.get(batchId);
    if (!stored) {
      res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Unknown batchId",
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
