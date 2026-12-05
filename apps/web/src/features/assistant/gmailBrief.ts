import type { GmailAlert } from '@biruh-enat/shared';
import i18n from '../../i18n';

const ALERT_TYPE_KEYS: Record<GmailAlert['type'], string> = {
  new_signin: 'assistant.alertType_new_signin',
  password_change: 'assistant.alertType_password_change',
  recovery_change: 'assistant.alertType_recovery_change',
  breach_notice: 'assistant.alertType_breach_notice',
  '2fa_change': 'assistant.alertType_2fa_change',
  other: 'assistant.alertType_other',
};

/** Localized labels for Gmail alert types (current i18n language). */
export const ALERT_TYPE_LABEL: Record<GmailAlert['type'], string> = new Proxy(
  {} as Record<GmailAlert['type'], string>,
  {
    get(_target, prop: string) {
      const key = ALERT_TYPE_KEYS[prop as GmailAlert['type']];
      return key ? i18n.t(key) : prop;
    },
  },
);

export type DailyBriefMeta = {
  source?: string;
  messageCount?: number;
  demo?: boolean;
};

/** Stable fingerprint for today's brief (date + alert identity). */
export function gmailBriefFingerprint(alerts: GmailAlert[]): string {
  const day = new Date().toISOString().slice(0, 10);
  const body = alerts
    .map((a) => `${a.type}|${a.date}|${a.sender}|${a.action}`)
    .sort()
    .join(';');
  return `${day}::${body}`;
}

const BRIEF_STORAGE_KEY = 'shevolution_gmail_brief_fp';

export function wasBriefShownToday(fingerprint: string): boolean {
  try {
    return sessionStorage.getItem(BRIEF_STORAGE_KEY) === fingerprint;
  } catch {
    return false;
  }
}

export function markBriefShown(fingerprint: string): void {
  try {
    sessionStorage.setItem(BRIEF_STORAGE_KEY, fingerprint);
  } catch {
    /* ignore */
  }
}

/**
 * Short daily email security update for the chat thread (≤~120 words).
 * Uses current UI language.
 */
export function buildDailyEmailBrief(
  alerts: GmailAlert[],
  meta: DailyBriefMeta = {},
): string {
  const demoNote = meta.demo ? i18n.t('assistant.briefDemoNote') : '';
  const scanned =
    typeof meta.messageCount === 'number' && meta.messageCount > 0
      ? i18n.t('assistant.briefScanned', { count: meta.messageCount })
      : '';

  if (!alerts.length) {
    return i18n.t('assistant.briefEmpty', { demo: demoNote, scanned });
  }

  const top = alerts.slice(0, 3);
  const lines = top.map((a, i) => {
    const label = ALERT_TYPE_LABEL[a.type] || a.type;
    const when = a.date ? ` (${a.date})` : '';
    const action = a.action ? ` → ${a.action}` : '';
    return `${i + 1}. ${label} · ${a.sender}${when}${action}`;
  });

  const more =
    alerts.length > 3
      ? `\n${i18n.t('assistant.briefMore', { count: alerts.length - 3 })}`
      : '';

  return (
    `${i18n.t('assistant.briefHeader', { demo: demoNote, scanned })}\n` +
    `${lines.join('\n')}${more}\n\n` +
    i18n.t('assistant.briefFooter')
  );
}
