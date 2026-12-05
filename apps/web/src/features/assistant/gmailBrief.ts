import type { GmailAlert } from '@biruh-enat/shared';

const ALERT_TYPE_LABEL: Record<GmailAlert['type'], string> = {
  new_signin: 'Unrecognized sign-in',
  password_change: 'Password change',
  recovery_change: 'Recovery info changed',
  breach_notice: 'Breach notice',
  '2fa_change': '2-Step Verification',
  other: 'Security notice',
};

export { ALERT_TYPE_LABEL };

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
 * English base; keep grade-6 tone per F1.
 */
export function buildDailyEmailBrief(
  alerts: GmailAlert[],
  meta: DailyBriefMeta = {},
): string {
  const demoNote = meta.demo
    ? ' (demo inbox — synthetic alerts for this walkthrough)'
    : '';
  const scanned =
    typeof meta.messageCount === 'number' && meta.messageCount > 0
      ? ` I scanned ${meta.messageCount} recent security-related message header${meta.messageCount === 1 ? '' : 's'}.`
      : '';

  if (!alerts.length) {
    return (
      `Here's your daily email security update${demoNote}.${scanned} ` +
      `No suspicious sign-in, password, or recovery alerts showed up in this scan. ` +
      `You're in control — nothing is shared without your approval. You've got this.`
    );
  }

  const top = alerts.slice(0, 3);
  const lines = top.map((a, i) => {
    const label = ALERT_TYPE_LABEL[a.type] || a.type;
    const when = a.date ? ` (${a.date})` : '';
    const action = a.action ? ` → ${a.action}` : '';
    return `${i + 1}. ${label} from ${a.sender}${when}${action}`;
  });

  const more =
    alerts.length > top.length
      ? ` Plus ${alerts.length - top.length} more in the panel.`
      : '';

  return (
    `Here's your daily email security update${demoNote}.${scanned} ` +
    `I found ${alerts.length} alert${alerts.length === 1 ? '' : 's'}:\n\n` +
    `${lines.join('\n')}${more}\n\n` +
    `Review each one when you're ready. Nothing leaves this app without your approval.`
  );
}
