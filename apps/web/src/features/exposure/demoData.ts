/** Synthetic Selam demo graph — FE-8/9/10 · fictional only */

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
  /** Vision-board polaroid tilt in degrees */
  tilt: number;
  /** Pushpin color */
  pin: string;
  tone: 'cream' | 'lavender' | 'mint' | 'blush' | 'violet';
  insight: Insight;
};

export const SOURCE_OPTIONS: Array<{
  id: SourceKind;
  title: string;
  subtitle: string;
}> = [
  {
    id: 'export',
    title: 'Social export',
    subtitle: 'Upload ZIP archive',
  },
  {
    id: 'screenshots',
    title: 'Screenshots',
    subtitle: 'Select local images',
  },
  {
    id: 'url',
    title: 'Public post URL',
    subtitle: 'Paste a single link',
  },
  {
    id: 'demo',
    title: 'Demo profile',
    subtitle: 'Fictional example',
  },
];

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
      inferred: 'A public morning photo shows a café window and cup.',
      why: 'On its own, a café photo shares very little, unless background reflections or captions add context.',
      fix: 'Keep captions general and avoid tagging the exact café while you are still there.',
      fixType: 'delay_posting',
    },
  },
  {
    id: 'location',
    category: 'location',
    label: 'Location clue',
    title: 'Bole street sign',
    subtitle: 'Visible in window reflection',
    tilt: 2.8,
    pin: '#6d28d9',
    tone: 'lavender',
    insight: {
      risk: 'Moderate · Demo',
      riskLevel: 'medium',
      inferred:
        'A street sign visible through the window points to a specific Bole intersection.',
      why: 'Repeated location clues can help someone narrow down neighborhoods you visit.',
      fix: 'Crop background street signs or blur storefronts before posting publicly.',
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
        'A staff lanyard in the corner of a photo shows a company color and partial logo.',
      why: 'Combining workplace clues with commute times can make your routine predictable.',
      fix: 'Tuck work badges away before taking casual photos.',
      fixType: 'crop',
    },
  },
  {
    id: 'routine',
    category: 'routine',
    label: 'Daily routine',
    title: 'Weekdays · 8:15 AM',
    subtitle: 'Recurring timestamps',
    tilt: 4.2,
    pin: '#eaa016',
    tone: 'blush',
    insight: {
      risk: 'Moderate · Demo',
      riskLevel: 'medium',
      inferred:
        'Similar posts appear around 8:15 AM on Tuesdays and Thursdays.',
      why: 'Consistent timestamps can reveal when you are regularly in a certain area.',
      fix: 'Share routine photos later in the evening or to close friends only.',
      fixType: 'delay_posting',
    },
  },
  {
    id: 'identity',
    category: 'identity',
    label: 'Combined insight',
    title: 'Identity & routine',
    subtitle: 'Tap to see why this matters',
    tilt: -1.5,
    pin: '#7c3aed',
    tone: 'violet',
    insight: {
      risk: 'Moderate · Demo',
      riskLevel: 'medium',
      inferred:
        'Combining a recurring morning café post with a visible street sign and lanyard could suggest your weekday neighborhood and commute window.',
      why: 'Individual posts often feel harmless, but together they can narrow down where you spend time regularly.',
      fix: 'Delay posting location photos until after you leave, or crop out street signs and ID badges.',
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
    body: 'Turn off automatic location tagging on social apps and check older posts for neighborhood check-ins.',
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

export function consentLabelFor(source: SourceKind): string {
  switch (source) {
    case 'export':
      return 'I give permission to analyze the selected social export locally on this screen.';
    case 'screenshots':
      return 'I give permission to analyze the selected screenshots locally on this screen.';
    case 'url':
      return 'I give permission to analyze the public post URL locally on this screen.';
    case 'demo':
    default:
      return 'I give permission to analyze the selected demo profile locally on this screen.';
  }
}
