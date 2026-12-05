/**
 * Deterministic metadata-only evidence pack summary (FE-12 / BE evidence).
 * Used when the LLM is unavailable so pack generation still works.
 * Never includes evidence bytes — only hashes and approved notes.
 */

export type EvidenceMetaLike = {
  id?: string;
  fileName?: string;
  mime?: string;
  sha256?: string;
  deviceTime?: string;
  receivedAt?: string;
  source?: string;
  sizeBytes?: number;
};

export function buildFallbackEvidenceSummary(
  metadata: EvidenceMetaLike[],
  userNotes = "",
) {
  const items = Array.isArray(metadata) ? metadata : [];
  const exhibitSchedule = items.map((item, index) => {
    const exhibitId = `EX-${String(index + 1).padStart(3, "0")}`;
    const fileName = String(item.fileName || "evidence.bin");
    const mime = String(item.mime || "application/octet-stream");
    const sha256 = String(item.sha256 || "");
    return {
      exhibit_id: exhibitId,
      item_id: String(item.id || `item_${index + 1}`),
      file_name: fileName,
      mime_type: mime,
      device_time_utc: item.deviceTime ? String(item.deviceTime) : undefined,
      received_at_utc: item.receivedAt ? String(item.receivedAt) : undefined,
      sha256,
      source: item.source ? String(item.source) : "upload",
      neutral_description: `${mime} item "${fileName}" preserved as ciphertext; SHA-256 ${sha256 || "(not recorded)"}.`,
    };
  });

  const chronology = exhibitSchedule.map((exhibit) => ({
    when_utc: exhibit.received_at_utc || exhibit.device_time_utc || new Date().toISOString(),
    what_observed: `Encrypted vault receipt recorded for ${exhibit.exhibit_id} (${exhibit.file_name}).`,
    exhibit_ids: [exhibit.exhibit_id],
  }));

  const notesLine = userNotes.trim()
    ? ` User-approved notes (metadata only): ${userNotes.trim()}`
    : "";

  const narrative =
    items.length === 0
      ? "No evidence items were selected. This pack contains methodology and custody notes only."
      : `The producing party preserved ${items.length} encrypted digital item(s) in a client-side vault. ` +
        `Each item was hashed with SHA-256 on the device before upload; the server stores ciphertext only.` +
        notesLine;

  return {
    document_title: "Digital Evidence Pack — Integrity Schedule",
    purpose:
      "Assist counsel or legal aid in reviewing preserved digital materials; not a finding of fact.",
    methodology:
      "Client-side SHA-256 hashing and AES-256-GCM encryption before upload; server stores ciphertext only; pack assembled locally after decryption; append-only custody hash chain recorded.",
    factual_narrative: narrative,
    incident_summary: narrative,
    chronology,
    conduct_labels: [] as string[],
    exhibit_schedule: exhibitSchedule,
    integrity_statement:
      "SHA-256 was computed on-device before upload. Any change to file bytes yields a different digest. Custody entries form a hash chain.",
    authentication_notes:
      "Under Computer Crime Proclamation No. 958/2016 Arts. 33–34, electronic records may be admissible and the producing party bears the burden of authenticity. This text is legal information, not legal advice.",
    applicable_provisions: [
      {
        instrument: "Computer Crime (Proc. 958/2016)",
        article: "13",
        relevance:
          "Addresses intimidation and related computer-system offences (information only).",
      },
      {
        instrument: "Computer Crime (Proc. 958/2016)",
        article: "33",
        relevance: "Admissibility of electronic records in computer-crime matters.",
      },
      {
        instrument: "Computer Crime (Proc. 958/2016)",
        article: "34",
        relevance: "Burden of proving authenticity of electronic evidence.",
      },
    ],
    limitations:
      "Court admissibility is not guaranteed. Synthetic or demo materials must not be presented as real incidents. AI assistance, when used, receives metadata and approved notes only — never evidence bytes.",
    disclaimer:
      "Legal information only — not legal advice. Consent first. She chooses every item. Ciphertext in the vault.",
    summary_source: "metadata_fallback",
  };
}
