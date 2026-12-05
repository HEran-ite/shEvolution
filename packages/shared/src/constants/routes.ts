/** Frontend paths — keep in sync with React Router */
export const WebRoutes = {
  home: '/',
  assistant: '/assistant',
  exposure: '/exposure',
  evidence: '/evidence',
  scan: '/scan',
  sos: '/sos',
  settings: '/settings',
  settingsExport: '/settings/export',
  settingsDelete: '/settings/delete',
  login: '/login',
  register: '/register',
  forgotPassword: '/forgot-password',
  resetPassword: '/reset-password',
  notes: '/notes',
} as const;

/** API path helpers (relative to /api) */
export const ApiRoutes = {
  health: '/health',
  chat: '/chat',
  tts: '/tts',
  oauthGoogleStart: '/oauth/google/start',
  oauthGoogleBegin: '/oauth/google/begin',
  oauthGoogleCallback: '/oauth/google/callback',
  oauthGoogleStatus: '/oauth/google/status',
  oauthGoogleDemo: '/oauth/google/demo',
  oauthGoogle: '/oauth/google',
  gmailSummary: '/gmail/summary',
  exposureIngest: '/exposure/ingest',
  exposureAnalyze: '/exposure/analyze',
  exposureChain: (batchId: string) => `/exposure/chains/${batchId}`,
  exposureInference: (id: string) => `/exposure/inferences/${id}`,
  evidence: '/evidence',
  evidenceBlob: (id: string) => `/evidence/${id}/blob`,
  evidenceSummary: '/evidence/summary',
  custody: '/custody',
  custodyVerify: '/custody/verify',
  mediaScan: '/media/scan',
  takedown: (evidenceId: string) => `/takedown/${evidenceId}`,
  jobs: (id: string) => `/jobs/${id}`,
  alert: '/alert',
  ussd: '/ussd',
  me: '/me',
  privacyExport: '/privacy/export',
} as const;

export const APP_PUBLIC_NAME = 'SHEvolution';
export const APP_INTERNAL_NAME = 'Biruh-Enat';
