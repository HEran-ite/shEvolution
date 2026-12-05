/**
 * Map SRS §3.3 ExposureChain JSON → vision-board GraphNode cards.
 * Sanitizes inference text so exact places/times are not shown.
 */
import type { GraphNode, NodeCategory } from './demoData';

export type ApiFragment = {
  id: string;
  post_ref: string;
  clue_type: string;
  value: string;
  method: string;
  confidence: number;
  posted_at?: string;
};

export type ApiInference = {
  id: string;
  from: string[];
  conclusion: string;
  harm_type: string;
  risk: 'low' | 'medium' | 'high' | string;
  fix: { type: string; target: string; instruction: string };
};

export type ApiExposureChain = {
  fragments: ApiFragment[];
  inferences: ApiInference[];
};

const PINS = ['#e0402a', '#6d28d9', '#246358', '#eaa016', '#7c3aed', '#db2777'];
const TILTS = [-3.5, 2.8, -2.2, 4.2, -1.5, 3.1];
const TONES: GraphNode['tone'][] = [
  'cream',
  'lavender',
  'mint',
  'blush',
  'violet',
  'cream',
];

/** Strip clock times and overly specific address-like tokens from display text. */
export function sanitizeRiskText(input: string): string {
  let s = input;
  // Exact times: 7:30, 08:15 AM, 8.15
  s = s.replace(
    /\b([01]?\d|2[0-3])[:.][0-5]\d(\s?(AM|PM|am|pm))?\b/g,
    'morning/afternoon hours',
  );
  // Common exact venue/street patterns → general
  s = s.replace(/\b(Bole|Tomoca|Kazanchis|Piassa|CMC|Sar Bet)\b/gi, 'a nearby area');
  s = s.replace(/\b\d{1,5}\s+\w+\s+(Street|St|Road|Rd|Avenue|Ave)\b/gi, 'a street');
  return s;
}

function categoryFromClue(clue: string): NodeCategory {
  switch (clue) {
    case 'workplace':
      return 'workplace';
    case 'schedule':
    case 'gym':
    case 'route':
      return 'routine';
    case 'home_area':
    case 'venue':
    case 'school':
      return 'location';
    default:
      return 'post';
  }
}

function labelFor(category: NodeCategory): string {
  switch (category) {
    case 'workplace':
      return 'Workplace clue';
    case 'routine':
      return 'Daily routine';
    case 'location':
      return 'Location clue';
    case 'identity':
      return 'Combined insight';
    default:
      return 'Public post';
  }
}

function riskLabel(risk: string): { text: string; level: InsightLevel } {
  const level = (['low', 'medium', 'high'].includes(risk)
    ? risk
    : 'medium') as InsightLevel;
  const pretty =
    level === 'low' ? 'Low' : level === 'high' ? 'High' : 'Moderate';
  return { text: `${pretty} · Pattern`, level };
}

type InsightLevel = 'low' | 'medium' | 'high';

function shortTitle(value: string): string {
  const cleaned = sanitizeRiskText(value);
  const cut = cleaned.split(/[—–|-]/)[0]?.trim() || cleaned;
  return cut.length > 42 ? `${cut.slice(0, 40)}…` : cut;
}

function shortSub(value: string, method: string): string {
  const cleaned = sanitizeRiskText(value);
  if (cleaned.includes('—') || cleaned.includes('–')) {
    const parts = cleaned.split(/[—–]/);
    return (parts[1] || method).trim();
  }
  return method.replace(/_/g, ' ');
}

function patternTitle(harm: string): string {
  switch (harm) {
    case 'whereabouts':
      return 'Routine & whereabouts';
    case 'routine':
      return 'Daily routine pattern';
    case 'identity':
      return 'Identity clues';
    case 'relationships':
      return 'Relationship clues';
    default:
      return harm.replace(/_/g, ' ');
  }
}

/** Build pin cards from API chain (fragments + top inference). */
export function chainToNodes(chain: ApiExposureChain): GraphNode[] {
  const fragmentNodes: GraphNode[] = chain.fragments.map((f, i) => {
    const category = categoryFromClue(f.clue_type);
    const risk = riskLabel(
      f.confidence >= 0.85 ? 'medium' : f.confidence >= 0.6 ? 'low' : 'low',
    );
    const safeValue = sanitizeRiskText(f.value);
    return {
      id: f.id,
      category,
      label: labelFor(category),
      title: shortTitle(f.value),
      subtitle: shortSub(f.value, f.method),
      tilt: TILTS[i % TILTS.length],
      pin: PINS[i % PINS.length],
      tone:
        TONES[i % TONES.length] === 'violet'
          ? 'cream'
          : TONES[i % TONES.length],
      insight: {
        risk: risk.text,
        riskLevel: risk.level,
        inferred: safeValue,
        why: `This clue alone is limited. Combined with others it can strengthen a ${labelFor(category).toLowerCase()} pattern.`,
        fix: 'Review who can see this post, crop sensitive background details, or delay sharing until you leave.',
        fixType: 'crop',
      },
    };
  });

  const top = chain.inferences[0];
  if (top) {
    const risk = riskLabel(top.risk);
    const n = top.from?.length || chain.fragments.length;
    const safeConclusion = sanitizeRiskText(top.conclusion);
    fragmentNodes.push({
      id: top.id,
      category: 'identity',
      label: 'Combined insight',
      title: patternTitle(top.harm_type),
      subtitle: 'Tap to see why this matters',
      tilt: -1.5,
      pin: '#7c3aed',
      tone: 'violet',
      insight: {
        risk: risk.text,
        riskLevel: risk.level,
        inferred: safeConclusion,
        why: `${n} linked post(s) form a risk pattern. Fixes stay under your control.`,
        fix: sanitizeRiskText(top.fix.instruction),
        fixType: top.fix.type,
      },
    });
  }

  return fragmentNodes;
}

export function pickDefaultNodeId(nodes: GraphNode[]): string {
  return nodes.find((n) => n.category === 'identity')?.id ?? nodes[0]?.id ?? '';
}
