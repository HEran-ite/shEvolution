/**
 * Synthetic Selam Exposure Chain — fictional Addis Ababa persona only.
 * Used for Demo profile + DEMO_MODE fallbacks (FE-8/9/10 · SRS §3.3).
 */
import type { ExposureChain } from "../ai/schemas.js";

export const SELAM_DEMO_CHAIN: ExposureChain = {
  fragments: [
    {
      id: "f_post",
      post_ref: "selam_ig_cafe_01",
      clue_type: "venue",
      value: "Morning café photo — caption + window reflection",
      method: "visual",
      confidence: 0.78,
      posted_at: "2026-11-04T08:12:00Z",
    },
    {
      id: "f_location",
      post_ref: "selam_ig_cafe_01",
      clue_type: "home_area",
      value: "Bole street sign visible in window reflection",
      method: "ocr",
      confidence: 0.74,
      posted_at: "2026-11-04T08:12:00Z",
    },
    {
      id: "f_work",
      post_ref: "selam_tiktok_work_02",
      clue_type: "workplace",
      value: "Staff badge lanyard — partial logo in frame",
      method: "visual",
      confidence: 0.7,
      posted_at: "2026-11-05T17:40:00Z",
    },
    {
      id: "f_routine",
      post_ref: "selam_ig_series_am",
      clue_type: "schedule",
      value: "Similar posts around 8:15 AM on weekdays",
      method: "timestamp",
      confidence: 0.88,
      posted_at: "2026-11-06T08:15:00Z",
    },
  ],
  inferences: [
    {
      id: "i_identity",
      from: ["f_post", "f_location", "f_work", "f_routine"],
      conclusion:
        "Combining a recurring morning café post with a visible street sign and lanyard could suggest her weekday neighborhood and commute window.",
      harm_type: "whereabouts",
      risk: "medium",
      fix: {
        type: "delay_posting",
        target: "f_routine",
        instruction:
          "Delay posting location photos until after you leave, or crop out street signs and ID badges.",
      },
    },
  ],
};
