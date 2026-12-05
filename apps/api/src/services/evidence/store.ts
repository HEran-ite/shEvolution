import { createHash, randomUUID } from "node:crypto";
import { supabaseAdmin, vaultPersistenceEnabled } from "../../db/admin.js";

export type CustodyAction =
  | "added"
  | "viewed"
  | "exported"
  | "shared"
  | "scanned"
  | "deleted";

export type EvidenceItem = {
  id: string;
  userId: string;
  sha256: string;
  mime: string;
  sizeBytes: number;
  source: "upload" | "screenshot" | "recording" | "export";
  deviceTime?: string;
  receivedAt: string;
  saltB64: string;
  ivB64: string;
  /** Present for in-memory demo only. Durable vault keeps bytes in Storage. */
  ciphertextB64?: string;
  storagePath?: string;
  fileName: string;
};

export type CustodyEntry = {
  id: string;
  userId: string;
  evidenceId: string;
  action: CustodyAction;
  actor: string;
  ts: string;
  prevHash: string;
  entryHash: string;
};

export type VaultPersistence = "supabase" | "memory";

const memoryItems = new Map<string, EvidenceItem>();
const memoryCustody: CustodyEntry[] = [];

/**
 * Once we learn the vault migration is missing on this Supabase project,
 * stay on in-memory mode so signed-in demos do not 500 (local has no
 * service role → already memory; prod with service role needs the SQL).
 */
let vaultSchemaOk: boolean | null = null;

function errorMessage(err: unknown): string {
  if (typeof err === "object" && err && "message" in err) {
    return String((err as { message?: unknown }).message ?? "");
  }
  return err instanceof Error ? err.message : String(err ?? "");
}

function isMissingVaultSchemaError(err: unknown): boolean {
  const msg = errorMessage(err);
  const code =
    typeof err === "object" && err && "code" in err
      ? String((err as { code?: unknown }).code ?? "")
      : "";
  return (
    code === "PGRST205" ||
    /Could not find the table ['"]?public\.(evidence_items|custody_log)/i.test(
      msg,
    ) ||
    /relation ['"]?public\.(evidence_items|custody_log)['"]? does not exist/i.test(
      msg,
    ) ||
    /append_custody_entry/i.test(msg)
  );
}

/** Supabase pgcrypto in `extensions` — unfixed SQL raises digest(bytea, unknown). */
function isCustodyDigestError(err: unknown): boolean {
  return /function digest\s*\(/i.test(errorMessage(err));
}

function markVaultSchemaMissing() {
  vaultSchemaOk = false;
}

function sha256Hex(input: string): string {
  return createHash("sha256").update(input, "utf8").digest("hex");
}

function normalizeSha(input: string): string {
  return input.toLowerCase().replace(/^0x/, "");
}

function assertSha(sha256: string) {
  if (!/^[a-f0-9]{64}$/.test(sha256)) {
    throw new Error("sha256 must be 64-char hex");
  }
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );
}

/** Durable vault only when service role is configured and user id is a real UUID. */
export function shouldPersistDurable(userId: string): boolean {
  if (vaultSchemaOk === false) return false;
  return vaultPersistenceEnabled() && isUuid(userId);
}

export function persistenceModeFor(userId: string): VaultPersistence {
  return shouldPersistDurable(userId) ? "supabase" : "memory";
}

/** Why the vault is memory vs supabase — for honest UI banners. */
export function persistenceReasonFor(
  userId: string,
): "supabase" | "anonymous" | "no_service_role" | "schema_missing" {
  if (shouldPersistDurable(userId)) return "supabase";
  if (vaultSchemaOk === false) return "schema_missing";
  if (!vaultPersistenceEnabled()) return "no_service_role";
  return "anonymous";
}

function memoryLatestCustodyHash(userId: string): string {
  for (let i = memoryCustody.length - 1; i >= 0; i--) {
    if (memoryCustody[i]!.userId === userId) return memoryCustody[i]!.entryHash;
  }
  return "";
}

function memoryAppendCustody(input: {
  userId: string;
  evidenceId: string;
  action: CustodyAction;
  actor?: string;
  evidenceSha256: string;
}): CustodyEntry {
  const prevHash = memoryLatestCustodyHash(input.userId);
  const ts = new Date().toISOString();
  const entryHash = sha256Hex(
    `${prevHash}|${input.evidenceSha256}|${input.action}|${ts}`,
  );
  const entry: CustodyEntry = {
    id: randomUUID(),
    userId: input.userId,
    evidenceId: input.evidenceId,
    action: input.action,
    actor: input.actor || "user",
    ts,
    prevHash,
    entryHash,
  };
  memoryCustody.push(entry);
  return entry;
}

function memoryLatestChainHash(evidenceId: string): string | undefined {
  for (let i = memoryCustody.length - 1; i >= 0; i--) {
    if (memoryCustody[i]!.evidenceId === evidenceId) {
      return memoryCustody[i]!.entryHash;
    }
  }
  return undefined;
}

async function durableLatestChainHash(
  userId: string,
  evidenceId: string,
): Promise<string | undefined> {
  if (!supabaseAdmin) return undefined;
  const { data } = await supabaseAdmin
    .from("custody_log")
    .select("entry_hash")
    .eq("user_id", userId)
    .eq("evidence_id", evidenceId)
    .order("id", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data?.entry_hash ? String(data.entry_hash) : undefined;
}

function mapCustodyRow(row: Record<string, unknown>): CustodyEntry {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    evidenceId: String(row.evidence_id),
    action: row.action as CustodyAction,
    actor: String(row.actor || "user"),
    ts: new Date(String(row.ts)).toISOString(),
    prevHash: String(row.prev_hash ?? ""),
    entryHash: String(row.entry_hash),
  };
}

/** Direct insert when RPC digest is broken (pre-fix SQL on Supabase). */
async function durableAppendCustodyViaInsert(input: {
  userId: string;
  evidenceId: string;
  action: CustodyAction;
  actor?: string;
  evidenceSha256: string;
}): Promise<CustodyEntry> {
  if (!supabaseAdmin) throw new Error("Supabase admin client unavailable");

  const { data: prevRow } = await supabaseAdmin
    .from("custody_log")
    .select("entry_hash")
    .eq("user_id", input.userId)
    .order("id", { ascending: false })
    .limit(1)
    .maybeSingle();

  const prevHash = prevRow?.entry_hash ? String(prevRow.entry_hash) : "";
  const ts = new Date().toISOString();
  const entryHash = sha256Hex(
    `${prevHash}|${input.evidenceSha256}|${input.action}|${ts}`,
  );

  const { data, error } = await supabaseAdmin
    .from("custody_log")
    .insert({
      user_id: input.userId,
      evidence_id: input.evidenceId,
      action: input.action,
      actor: input.actor || "user",
      ts,
      prev_hash: prevHash,
      entry_hash: entryHash,
    })
    .select("*")
    .single();

  if (error) throw new Error(error.message || "custody insert failed");
  if (!data) throw new Error("custody insert returned empty");
  return mapCustodyRow(data as Record<string, unknown>);
}

async function durableAppendCustody(input: {
  userId: string;
  evidenceId: string;
  action: CustodyAction;
  actor?: string;
  evidenceSha256: string;
}): Promise<CustodyEntry> {
  if (!supabaseAdmin) throw new Error("Supabase admin client unavailable");
  const { data, error } = await supabaseAdmin.rpc("append_custody_entry", {
    p_user_id: input.userId,
    p_evidence_id: input.evidenceId,
    p_action: input.action,
    p_evidence_sha256: input.evidenceSha256,
    p_actor: input.actor || "user",
  });
  if (error) {
    if (isCustodyDigestError(error) || isMissingVaultSchemaError(error)) {
      return durableAppendCustodyViaInsert(input);
    }
    throw new Error(error.message || "custody append failed");
  }
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) throw new Error("custody append returned empty");
  return mapCustodyRow(row as Record<string, unknown>);
}

/** Metadata only — never returns ciphertext / salt / iv. */
export function publicEvidenceMeta(
  item: EvidenceItem,
  chainHash?: string,
) {
  return {
    id: item.id,
    fileName: item.fileName,
    mime: item.mime,
    sha256: item.sha256,
    chainHash: chainHash ?? memoryLatestChainHash(item.id),
    deviceTime: item.deviceTime,
    receivedAt: item.receivedAt,
    sizeBytes: item.sizeBytes,
    source: item.source,
  };
}

export async function addEvidenceItem(input: {
  userId: string;
  sha256: string;
  mime: string;
  sizeBytes: number;
  source?: EvidenceItem["source"];
  deviceTime?: string;
  saltB64: string;
  ivB64: string;
  ciphertextB64: string;
  fileName: string;
}): Promise<{ item: EvidenceItem; custody: CustodyEntry; persistence: VaultPersistence }> {
  const sha256 = normalizeSha(input.sha256);
  assertSha(sha256);
  if (!input.saltB64 || !input.ivB64 || !input.ciphertextB64) {
    throw new Error("salt, iv, and ciphertext are required");
  }

  const userId = input.userId || "demo-user";
  const source = input.source || "screenshot";
  const fileName = input.fileName || "evidence.bin";

  const saveInMemory = () => {
    const item: EvidenceItem = {
      id: `ev_${Date.now().toString(36)}_${randomUUID().slice(0, 8)}`,
      userId,
      sha256,
      mime: input.mime,
      sizeBytes: input.sizeBytes,
      source,
      deviceTime: input.deviceTime,
      receivedAt: new Date().toISOString(),
      saltB64: input.saltB64,
      ivB64: input.ivB64,
      ciphertextB64: input.ciphertextB64,
      fileName,
    };
    memoryItems.set(item.id, item);
    const custody = memoryAppendCustody({
      userId,
      evidenceId: item.id,
      action: "added",
      evidenceSha256: sha256,
    });
    return { item, custody, persistence: "memory" as const };
  };

  if (!shouldPersistDurable(userId)) {
    return saveInMemory();
  }

  if (!supabaseAdmin) throw new Error("Vault storage is not configured");

  const id = randomUUID();
  const storagePath = `${userId}/${id}.enc`;
  const cipherBuf = Buffer.from(input.ciphertextB64, "base64");

  const { error: uploadError } = await supabaseAdmin.storage
    .from("vault")
    .upload(storagePath, cipherBuf, {
      contentType: "application/octet-stream",
      upsert: false,
    });
  if (uploadError) {
    if (
      isMissingVaultSchemaError(uploadError) ||
      /Bucket not found|NoSuchBucket/i.test(uploadError.message || "")
    ) {
      markVaultSchemaMissing();
      return saveInMemory();
    }
    throw new Error(uploadError.message || "Failed to store encrypted blob");
  }

  const receivedAt = new Date().toISOString();
  const { error: insertError } = await supabaseAdmin.from("evidence_items").insert({
    id,
    user_id: userId,
    storage_path: storagePath,
    file_name: fileName,
    sha256,
    mime: input.mime,
    size_bytes: input.sizeBytes,
    source,
    device_time: input.deviceTime || null,
    received_at: receivedAt,
    salt: input.saltB64,
    iv: input.ivB64,
  });

  if (insertError) {
    await supabaseAdmin.storage.from("vault").remove([storagePath]);
    if (isMissingVaultSchemaError(insertError)) {
      markVaultSchemaMissing();
      return saveInMemory();
    }
    throw new Error(insertError.message || "Failed to save evidence metadata");
  }

  let custody: CustodyEntry;
  try {
    custody = await durableAppendCustody({
      userId,
      evidenceId: id,
      action: "added",
      evidenceSha256: sha256,
    });
  } catch (custodyError) {
    // Ciphertext + metadata already stored — do not wipe on custody-only failures
    // (e.g. unfixed digest RPC). Fall back to a local chain entry so upload succeeds.
    if (
      isCustodyDigestError(custodyError) ||
      isMissingVaultSchemaError(custodyError)
    ) {
      custody = memoryAppendCustody({
        userId,
        evidenceId: id,
        action: "added",
        evidenceSha256: sha256,
      });
    } else {
      await supabaseAdmin.from("evidence_items").delete().eq("id", id);
      await supabaseAdmin.storage.from("vault").remove([storagePath]);
      throw custodyError;
    }
  }

  const item: EvidenceItem = {
    id,
    userId,
    sha256,
    mime: input.mime,
    sizeBytes: input.sizeBytes,
    source,
    deviceTime: input.deviceTime,
    receivedAt,
    saltB64: input.saltB64,
    ivB64: input.ivB64,
    storagePath,
    fileName,
  };
  return { item, custody, persistence: "supabase" };
}

/**
 * Hackathon bridge: uploads made before sign-in lived under "demo-user".
 * When she signs in (still on memory mode), claim those items so they appear.
 */
function claimAnonymousMemoryItems(userId: string) {
  if (!isUuid(userId)) return;
  for (const item of memoryItems.values()) {
    if (item.userId === "demo-user") item.userId = userId;
  }
  for (const entry of memoryCustody) {
    if (entry.userId === "demo-user") entry.userId = userId;
  }
}

function listEvidenceFromMemory(userId: string) {
  claimAnonymousMemoryItems(userId);
  return [...memoryItems.values()]
    .filter((i) => i.userId === userId)
    .map((item) => publicEvidenceMeta(item))
    .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
}

export async function listEvidence(userId: string) {
  if (!shouldPersistDurable(userId)) {
    return listEvidenceFromMemory(userId);
  }

  if (!supabaseAdmin) return [];

  const { data, error } = await supabaseAdmin
    .from("evidence_items")
    .select(
      "id, file_name, mime, sha256, device_time, received_at, size_bytes, source",
    )
    .eq("user_id", userId)
    .order("received_at", { ascending: false });

  if (error) {
    if (isMissingVaultSchemaError(error)) {
      markVaultSchemaMissing();
      return listEvidenceFromMemory(userId);
    }
    throw new Error(error.message || "Failed to list evidence");
  }

  const rows = data || [];
  const metas = await Promise.all(
    rows.map(async (row) => {
      const chainHash = await durableLatestChainHash(userId, String(row.id));
      return {
        id: String(row.id),
        fileName: String(row.file_name),
        mime: String(row.mime),
        sha256: String(row.sha256),
        chainHash,
        deviceTime: row.device_time
          ? new Date(row.device_time).toISOString()
          : undefined,
        receivedAt: new Date(row.received_at).toISOString(),
        sizeBytes: Number(row.size_bytes),
        source: row.source as EvidenceItem["source"],
      };
    }),
  );
  return metas;
}

export async function getEvidence(
  id: string,
  userId: string,
): Promise<EvidenceItem | undefined> {
  if (!shouldPersistDurable(userId)) {
    claimAnonymousMemoryItems(userId);
    const item = memoryItems.get(id);
    if (!item || item.userId !== userId) return undefined;
    return item;
  }

  if (!supabaseAdmin) return undefined;
  const { data, error } = await supabaseAdmin
    .from("evidence_items")
    .select("*")
    .eq("id", id)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    if (isMissingVaultSchemaError(error)) {
      markVaultSchemaMissing();
      claimAnonymousMemoryItems(userId);
      const item = memoryItems.get(id);
      if (!item || item.userId !== userId) return undefined;
      return item;
    }
    throw new Error(error.message || "Failed to load evidence");
  }
  if (!data) return undefined;

  return {
    id: String(data.id),
    userId: String(data.user_id),
    sha256: String(data.sha256),
    mime: String(data.mime),
    sizeBytes: Number(data.size_bytes),
    source: data.source as EvidenceItem["source"],
    deviceTime: data.device_time
      ? new Date(data.device_time).toISOString()
      : undefined,
    receivedAt: new Date(data.received_at).toISOString(),
    saltB64: String(data.salt),
    ivB64: String(data.iv),
    storagePath: String(data.storage_path),
    fileName: String(data.file_name),
  };
}

export async function getEvidenceBlobPayload(
  id: string,
  userId: string,
): Promise<{
  id: string;
  sha256: string;
  mime: string;
  fileName: string;
  sizeBytes: number;
  deviceTime?: string;
  receivedAt: string;
  salt: string;
  iv: string;
  ciphertextB64?: string;
  signedUrl?: string;
  expiresAt?: string;
} | null> {
  const item = await getEvidence(id, userId);
  if (!item) return null;

  const base = {
    id: item.id,
    sha256: item.sha256,
    mime: item.mime,
    fileName: item.fileName,
    sizeBytes: item.sizeBytes,
    deviceTime: item.deviceTime,
    receivedAt: item.receivedAt,
    salt: item.saltB64,
    iv: item.ivB64,
  };

  if (item.ciphertextB64) {
    return { ...base, ciphertextB64: item.ciphertextB64 };
  }

  if (!item.storagePath || !supabaseAdmin) {
    throw new Error("Encrypted blob is missing from storage");
  }

  const expiresIn = 60;
  const { data, error } = await supabaseAdmin.storage
    .from("vault")
    .createSignedUrl(item.storagePath, expiresIn);

  if (error || !data?.signedUrl) {
    throw new Error(error?.message || "Could not create signed download URL");
  }

  return {
    ...base,
    signedUrl: data.signedUrl,
    expiresAt: new Date(Date.now() + expiresIn * 1000).toISOString(),
  };
}

export async function listCustody(userId: string, evidenceId?: string) {
  if (!shouldPersistDurable(userId)) {
    return memoryCustody.filter(
      (c) =>
        c.userId === userId &&
        (!evidenceId || c.evidenceId === evidenceId),
    );
  }

  if (!supabaseAdmin) return [];
  let query = supabaseAdmin
    .from("custody_log")
    .select("*")
    .eq("user_id", userId)
    .order("id", { ascending: true });
  if (evidenceId) query = query.eq("evidence_id", evidenceId);

  const { data, error } = await query;
  if (error) throw new Error(error.message || "Failed to list custody");

  return (data || []).map((row) => ({
    id: String(row.id),
    userId: String(row.user_id),
    evidenceId: String(row.evidence_id),
    action: row.action as CustodyAction,
    actor: String(row.actor || "user"),
    ts: new Date(row.ts).toISOString(),
    prevHash: String(row.prev_hash ?? ""),
    entryHash: String(row.entry_hash),
  }));
}

export async function markExported(itemIds: string[], userId: string) {
  const entries: CustodyEntry[] = [];
  for (const id of itemIds) {
    const item = await getEvidence(id, userId);
    if (!item) continue;
    if (shouldPersistDurable(userId)) {
      entries.push(
        await durableAppendCustody({
          userId,
          evidenceId: id,
          action: "exported",
          evidenceSha256: item.sha256,
        }),
      );
    } else {
      entries.push(
        memoryAppendCustody({
          userId,
          evidenceId: id,
          action: "exported",
          evidenceSha256: item.sha256,
        }),
      );
    }
  }
  return entries;
}

export async function deleteEvidenceItem(id: string, userId: string) {
  if (!shouldPersistDurable(userId)) claimAnonymousMemoryItems(userId);
  const item = await getEvidence(id, userId);
  if (!item) return null;

  if (!shouldPersistDurable(userId)) {
    const custody = memoryAppendCustody({
      userId,
      evidenceId: id,
      action: "deleted",
      evidenceSha256: item.sha256,
    });
    memoryItems.delete(id);
    return { id, custody };
  }

  if (!supabaseAdmin) return null;

  const custody = await durableAppendCustody({
    userId,
    evidenceId: id,
    action: "deleted",
    evidenceSha256: item.sha256,
  });

  if (item.storagePath) {
    await supabaseAdmin.storage.from("vault").remove([item.storagePath]);
  }
  await supabaseAdmin.from("evidence_items").delete().eq("id", id).eq("user_id", userId);

  return { id, custody };
}
