/** SRS §3.3 Exposure Chain + related structured-output schemas. */

export const exposureChainSchema = {
  type: "object",
  properties: {
    fragments: {
      type: "array",
      items: {
        type: "object",
        properties: {
          id: { type: "string" },
          post_ref: { type: "string" },
          clue_type: {
            type: "string",
            enum: [
              "school",
              "workplace",
              "home_area",
              "venue",
              "gym",
              "route",
              "schedule",
              "person_present",
              "vehicle",
              "other",
            ],
          },
          value: { type: "string" },
          method: {
            type: "string",
            enum: [
              "caption",
              "ocr",
              "exif_gps",
              "landmark",
              "visual",
              "timestamp",
            ],
          },
          confidence: { type: "number" },
          posted_at: { type: "string" },
        },
        required: [
          "id",
          "post_ref",
          "clue_type",
          "value",
          "method",
          "confidence",
          "posted_at",
        ],
      },
    },
    inferences: {
      type: "array",
      items: {
        type: "object",
        properties: {
          id: { type: "string" },
          from: { type: "array", items: { type: "string" } },
          conclusion: { type: "string" },
          harm_type: {
            type: "string",
            enum: ["identity", "routine", "relationships", "whereabouts"],
          },
          risk: { type: "string", enum: ["low", "medium", "high"] },
          fix: {
            type: "object",
            properties: {
              type: {
                type: "string",
                enum: [
                  "delete",
                  "archive",
                  "remove_geotag",
                  "crop",
                  "restrict_audience",
                  "camera_location_off",
                  "delay_posting",
                ],
              },
              target: { type: "string" },
              instruction: { type: "string" },
            },
            required: ["type", "target", "instruction"],
          },
        },
        required: ["id", "from", "conclusion", "harm_type", "risk", "fix"],
      },
    },
  },
  required: ["fragments", "inferences"],
} as const;

export const gmailAlertsSchema = {
  type: "object",
  properties: {
    alerts: {
      type: "array",
      items: {
        type: "object",
        properties: {
          type: {
            type: "string",
            enum: [
              "new_signin",
              "password_change",
              "recovery_change",
              "breach_notice",
              "2fa_change",
              "other",
            ],
          },
          date: { type: "string" },
          sender: { type: "string" },
          evidence_snippet: { type: "string" },
          action: { type: "string" },
        },
        required: ["type", "date", "sender", "evidence_snippet", "action"],
      },
    },
  },
  required: ["alerts"],
} as const;

/** P4 / FE-12 — court-oriented pack summary (metadata + approved notes only). */
export const evidenceSummarySchema = {
  type: "object",
  properties: {
    document_title: { type: "string" },
    purpose: { type: "string" },
    methodology: { type: "string" },
    /** Neutral factual account only — no guilt conclusions. Also used as cover blurb. */
    factual_narrative: { type: "string" },
    /** @deprecated alias kept for older clients; mirror factual_narrative */
    incident_summary: { type: "string" },
    chronology: {
      type: "array",
      items: {
        type: "object",
        properties: {
          when_utc: { type: "string" },
          what_observed: { type: "string" },
          exhibit_ids: { type: "array", items: { type: "string" } },
        },
        required: ["when_utc", "what_observed", "exhibit_ids"],
      },
    },
    /** Neutral labels only, e.g. "alleged intimidation", never verdicts */
    conduct_labels: { type: "array", items: { type: "string" } },
    exhibit_schedule: {
      type: "array",
      items: {
        type: "object",
        properties: {
          exhibit_id: { type: "string" },
          item_id: { type: "string" },
          file_name: { type: "string" },
          mime_type: { type: "string" },
          device_time_utc: { type: "string" },
          received_at_utc: { type: "string" },
          sha256: { type: "string" },
          source: { type: "string" },
          neutral_description: { type: "string" },
        },
        required: [
          "exhibit_id",
          "item_id",
          "file_name",
          "mime_type",
          "sha256",
          "neutral_description",
        ],
      },
    },
    integrity_statement: { type: "string" },
    authentication_notes: { type: "string" },
    applicable_provisions: {
      type: "array",
      items: {
        type: "object",
        properties: {
          instrument: { type: "string" },
          article: { type: "string" },
          relevance: { type: "string" },
        },
        required: ["instrument", "article", "relevance"],
      },
    },
    limitations: { type: "string" },
    disclaimer: { type: "string" },
  },
  required: [
    "document_title",
    "purpose",
    "methodology",
    "factual_narrative",
    "incident_summary",
    "chronology",
    "conduct_labels",
    "exhibit_schedule",
    "integrity_statement",
    "authentication_notes",
    "applicable_provisions",
    "limitations",
    "disclaimer",
  ],
} as const;

export type ExposureChain = {
  fragments: Array<{
    id: string;
    post_ref: string;
    clue_type: string;
    value: string;
    method: string;
    confidence: number;
    posted_at: string;
  }>;
  inferences: Array<{
    id: string;
    from: string[];
    conclusion: string;
    harm_type: string;
    risk: "low" | "medium" | "high";
    fix: { type: string; target: string; instruction: string };
  }>;
};
