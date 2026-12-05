/** Synthetic Selam demo graph — FE-8/9/10 · risk-pattern wording only */

import { ENABLE_UNVERIFIED_SOURCES } from './flags';

export type SourceKind = 'export' | 'screenshots' | 'url' | 'demo';

export type GraphFilter = 'all' | 'post' | 'location' | 'routine' | 'workplace';

export type NodeCategory = GraphFilter | 'identity';

export type Insight = {
  risk: string;
  riskLevel: 'low' | 'medium' | 'high';
  inferred: string;
  why: string;
  fix: string;
  fixType: string;
};

export type GraphNode = {
  id: string;
  category: NodeCategory;
  label: string;
  title: string;
  subtitle: string;
  tilt: number;
  pin: string;
  tone: 'cream' | 'lavender' | 'mint' | 'blush' | 'violet';
  insight: Insight;
};

export const SOURCE_OPTIONS: Array<{
  id: SourceKind;
  title: string;
  subtitle: string;
  /** When true, only shown if ENABLE_UNVERIFIED_SOURCES */
  unverified?: boolean;
}> = [
  {
    id: 'export',
    title: 'Social export',
    subtitle: 'Official Download your information ZIP',
  },
  {
    id: 'screenshots',
    title: 'Screenshots',
    subtitle: 'Select local images',
    unverified: true,
  },
  {
    id: 'url',
    title: 'Public post URL',
    subtitle: 'Paste a single link',
    unverified: true,
  },
  {
    id: 'demo',
    title: 'Demo profile',
    subtitle: 'Fictional example',
  },
];

/** Cards shown in UI (hides URL/screenshots when flag is off). */
export function visibleSourceOptions() {
  return SOURCE_OPTIONS.filter(
    (o) => !o.unverified || ENABLE_UNVERIFIED_SOURCES,
  );
}

export const FILTERS: Array<{ id: GraphFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'post', label: 'Posts' },
  { id: 'location', label: 'Location' },
  { id: 'routine', label: 'Routine' },
  { id: 'workplace', label: 'Workplace' },
];

export const DEMO_NODES: GraphNode[] = [
  {
    id: 'post',
    category: 'post',
    label: 'Public post',
    title: 'Morning café photo',
    subtitle: 'Caption + window reflection',
    tilt: -3.5,
    pin: '#e0402a',
    tone: 'cream',
    insight: {
      risk: 'Low · Demo',
      riskLevel: 'low',
      inferred:
        'A public morning photo shows a café setting — on its own this is a limited clue.',
      why: 'Single venue-style posts share little until combined with other patterns.',
      fix: 'Keep captions general and avoid posting while you are still at the place.',
      fixType: 'delay_posting',
    },
  },
  {
    id: 'location',
    category: 'location',
    label: 'Location clue',
    title: 'Street sign in background',
    subtitle: 'Visible in window reflection',
    tilt: 2.8,
    pin: '#6d28d9',
    tone: 'lavender',
    insight: {
      risk: 'Moderate · Demo',
      riskLevel: 'medium',
      inferred:
        'A neighbourhood street sign appears in the background of a public photo.',
      why: 'Repeated area clues can suggest a home or frequent neighbourhood pattern.',
      fix: 'Crop background signs or blur storefronts before posting publicly.',
      fixType: 'crop',
    },
  },
  {
    id: 'workplace',
    category: 'workplace',
    label: 'Workplace clue',
    title: 'Staff badge lanyard',
    subtitle: 'Partial logo in frame',
    tilt: -2.2,
    pin: '#246358',
    tone: 'mint',
    insight: {
      risk: 'Moderate · Demo',
      riskLevel: 'medium',
      inferred:
        'A staff badge or lanyard in frame can signal a workplace connection.',
      why: 'Workplace clues plus routine patterns can make movements more predictable.',
      fix: 'Tuck work badges away before taking casual photos.',
      fixType: 'crop',
    },
  },
  {
    id: 'routine',
    category: 'routine',
    label: 'Daily routine',
    title: 'Weekday morning pattern',
    subtitle: 'Recurring post timing',
    tilt: 4.2,
    pin: '#eaa016',
    tone: 'blush',
    insight: {
      risk: 'Moderate · Demo',
      riskLevel: 'medium',
      inferred:
        'Several posts follow a similar weekday morning pattern.',
      why: 'Consistent posting rhythms can reveal when you are regularly active in an area.',
      fix: 'Share routine photos later in the day or with close friends only.',
      fixType: 'delay_posting',
    },
  },
  {
    id: 'identity',
    category: 'identity',
    label: 'Combined insight',
    title: 'Routine & whereabouts',
    subtitle: 'Tap to see why this matters',
    tilt: -1.5,
    pin: '#7c3aed',
    tone: 'violet',
    insight: {
      risk: 'Moderate · Demo',
      riskLevel: 'medium',
      inferred:
        '4 posts reveal a weekday morning routine, a nearby café, and a workplace clue when combined.',
      why: 'Individual posts often feel harmless, but together they can outline a routine pattern.',
      fix: 'Delay posting location-style photos until after you leave, or crop street signs and ID badges.',
      fixType: 'restrict_audience',
    },
  },
];

export const PRIVACY_STEPS: Array<{
  id: string;
  title: string;
  body: string;
  glyph: 'location' | 'workplace' | 'post' | 'routine';
}> = [
  {
    id: 'location-tags',
    title: 'Review location tags',
    body: 'Turn off automatic location tagging on social apps and check older posts for neighbourhood check-ins.',
    glyph: 'location',
  },
  {
    id: 'profile',
    title: 'Limit public profile details',
    body: 'Set your workplace, school, and bio details to friends-only or remove exact branch names.',
    glyph: 'workplace',
  },
  {
    id: 'old-posts',
    title: 'Check old public posts',
    body: 'Archive or limit the audience on older public photos that show familiar backgrounds or badges.',
    glyph: 'post',
  },
  {
    id: 'routine',
    title: 'Review visible routine information',
    body: 'Share regular gym, commute, or café stories later in the day rather than in real time.',
    glyph: 'routine',
  },
];

/** Analysis leaves the browser for export (Gemini); demo is synthetic on server. */
export function consentLabelFor(_source: SourceKind): string {
  return "I give permission to analyse my selected data. It's processed securely and deleted automatically after 24 hours.";
}
