/**
 * Synthetic Selam Exposure Chain — fictional persona only.
 * Risk-pattern wording (no exact places/times) for anti-stalking demo.
 */
import type { ExposureChain } from "../ai/schemas.js";

export const SELAM_DEMO_CHAIN: ExposureChain = {
  fragments: [
    {
      id: "f_post",
      post_ref: "selam_ig_cafe_01",
      clue_type: "venue",
      value: "Morning café photo — caption and window reflection",
      method: "visual",
      confidence: 0.78,
      posted_at: "2026-11-04T08:12:00Z",
    },
    {
      id: "f_location",
      post_ref: "selam_ig_cafe_01",
      clue_type: "home_area",
      value: "Neighbourhood street sign visible in background",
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
      value: "Several posts follow a similar weekday morning pattern",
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
        "4 posts reveal a weekday morning routine, a nearby café, and a workplace clue when combined.",
      harm_type: "whereabouts",
      risk: "medium",
      fix: {
        type: "delay_posting",
        target: "f_routine",
        instruction:
          "Delay posting location-style photos until after you leave, or crop street signs and ID badges.",
      },
    },
  ],
};
