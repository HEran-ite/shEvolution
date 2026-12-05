import { z } from 'zod';
import { SUPPORTED_LANGS } from '../constants/langs.js';

export const LangSchema = z.enum(SUPPORTED_LANGS);

export const JobStatusSchema = z.enum(['queued', 'running', 'done', 'failed']);

export const JobResponseSchema = z.object({
  status: JobStatusSchema,
  resultId: z.string().optional(),
  error: z.string().optional(),
});

export const GmailAlertTypeSchema = z.enum([
  'new_signin',
  'password_change',
  'recovery_change',
  'breach_notice',
  '2fa_change',
  'other',
]);

export const GmailAlertSchema = z.object({
  type: GmailAlertTypeSchema,
  date: z.string(),
  sender: z.string(),
  evidence_snippet: z.string().optional(),
  action: z.string(),
});

export const ChatRequestSchema = z.object({
  lang: LangSchema,
  messages: z.array(
    z.object({
      role: z.enum(['user', 'assistant', 'system']),
      content: z.string(),
    }),
  ),
});

export const CitationSchema = z.object({
  instrument: z.string(),
  article: z.string(),
  url: z.string().url().or(z.string()),
});

export const EvidenceSourceSchema = z.enum([
  'upload',
  'screenshot',
  'recording',
  'export',
]);

export const EvidenceUploadMetaSchema = z.object({
  sha256: z.string().length(64),
  deviceTime: z.string(),
  mime: z.string(),
  source: EvidenceSourceSchema,
});

export const EvidenceMetadataSchema = z.object({
  id: z.string(),
  fileName: z.string(),
  mime: z.string(),
  sha256: z.string(),
  chainHash: z.string().optional(),
  deviceTime: z.string().optional(),
  receivedAt: z.string(),
  sizeBytes: z.number().optional(),
  source: EvidenceSourceSchema,
});

export const CustodyActionSchema = z.enum([
  'added',
  'viewed',
  'exported',
  'shared',
  'scanned',
  'deleted',
]);

export const CustodyEntrySchema = z.object({
  id: z.string(),
  userId: z.string(),
  evidenceId: z.string(),
  action: CustodyActionSchema,
  actor: z.string(),
  ts: z.string(),
  prevHash: z.string(),
  entryHash: z.string(),
});

export const EvidenceUploadResponseSchema = z.object({
  id: z.string(),
  sha256: z.string(),
  receivedAt: z.string(),
  chainHash: z.string().optional(),
  persistence: z.enum(['supabase', 'memory']).optional(),
});

export const CustodyListResponseSchema = z.object({
  entries: z.array(CustodyEntrySchema),
});

export const CustodyVerificationSchema = z.object({
  ok: z.boolean(),
  brokenAt: z.string().nullable().optional(),
});

export const TakedownChannelSchema = z.object({
  platform: z.string(),
  formUrl: z.string(),
  prefilledText: z.string(),
  channel: z.enum(['form', 'email', 'stopncii']),
});

export const AlertRequestSchema = z.object({
  locationLabel: z.string().min(1).max(120),
  contactIds: z.array(z.string()).max(5).optional(),
});

export type JobResponse = z.infer<typeof JobResponseSchema>;
export type GmailAlert = z.infer<typeof GmailAlertSchema>;
export type ChatRequest = z.infer<typeof ChatRequestSchema>;
export type Citation = z.infer<typeof CitationSchema>;
export type EvidenceSource = z.infer<typeof EvidenceSourceSchema>;
export type EvidenceUploadMeta = z.infer<typeof EvidenceUploadMetaSchema>;
export type EvidenceMetadata = z.infer<typeof EvidenceMetadataSchema>;
export type CustodyAction = z.infer<typeof CustodyActionSchema>;
export type CustodyEntry = z.infer<typeof CustodyEntrySchema>;
export type EvidenceUploadResponse = z.infer<typeof EvidenceUploadResponseSchema>;
export type CustodyListResponse = z.infer<typeof CustodyListResponseSchema>;
export type TakedownChannel = z.infer<typeof TakedownChannelSchema>;
export type AlertRequest = z.infer<typeof AlertRequestSchema>;
