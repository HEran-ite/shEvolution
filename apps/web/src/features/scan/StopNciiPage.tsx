/** FE-13 · StopNCII handoff & guide — see docs/features/F3-scan-takedown.md & docs/PRIVACY.md */
import { Link } from 'react-router-dom';
import { WebRoutes } from '@biruh-enat/shared';
import styles from './StopNciiPage.module.css';

export const STOPNCII_OFFICIAL_URL = 'https://stopncii.org/';

const STEPS = [
  {
    title: 'Keep the original file on this device',
    body: 'Have the exact intimate image or video ready on the phone or computer you are using. Avoid cropping, screenshotting, or editing it first — changing the file changes its digital fingerprint.',
  },
  {
    title: 'Open the official StopNCII.org site',
    body: 'Tap “Open StopNCII.org” above to go straight to https://stopncii.org/ in a new tab, then choose Create Your Case on their site.',
  },
  {
    title: 'Generate the fingerprint in your browser',
    body: 'Select the file inside StopNCII.org. StopNCII creates the hash directly on your device — your photo or video stays on your device and is not uploaded to StopNCII or Daily Notes.',
  },
  {
    title: 'Save your Case Number and PIN safely',
    body: 'After submitting, StopNCII gives you a Case Number and PIN. Keep both somewhere private (never share the PIN) so you can check updates or withdraw your hashes anytime.',
  },
  {
    title: 'Also report any post that is already live',
    body: 'StopNCII lets participating platforms block or remove matching uploads on their side. If a copy is already online, also save evidence in your Vault and submit a direct report on that platform.',
  },
];

export function StopNciiPage() {
  return (
    <section className={styles.page} aria-labelledby="stopncii-title">
      <header className={styles.hero}>
        <div className={styles.badgeRow}>
          <span className={styles.privacyBadge}>
            <span aria-hidden>🔒</span> On-device hashing
          </span>
          <span className={styles.neutralTag}>F3 · Protect intimate media</span>
        </div>

        <h1 id="stopncii-title" className={styles.title}>
          How to use StopNCII
        </h1>

        <p className={styles.lead}>
          StopNCII.org is a free, confidential tool that helps stop non-consensual
          intimate images or videos from spreading online. Your file is never uploaded to
          Daily Notes or StopNCII — only a mathematical fingerprint (hash) generated in
          your browser is submitted by you.
        </p>

        <div className={styles.ctaBox}>
          <p className={styles.consentNote}>
            You stay in full control: StopNCII.org opens externally in a new tab, hashes
            your chosen file locally on your device, and submits only with your action on
            their site.
          </p>

          <div className={styles.ctaActions}>
            <a
              href={STOPNCII_OFFICIAL_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.primaryLink}
            >
              Open StopNCII.org ↗
            </a>
          </div>
        </div>
      </header>

      <article className={styles.card}>
        <h2>Your privacy comes first</h2>
        <div className={styles.privacyGrid}>
          <div className={styles.privacyItem}>
            <strong>Your media stays on your device</strong>
            <span>
              StopNCII computes the hash locally inside your browser. Daily Notes never
              uploads your intimate files to StopNCII on your behalf.
            </span>
          </div>
          <div className={styles.privacyItem}>
            <strong>You stay in control</strong>
            <span>
              You choose each item yourself, you submit directly on{' '}
              <code>stopncii.org</code>, and you can withdraw a case later using your Case
              Number and PIN.
            </span>
          </div>
        </div>
      </article>

      <article className={styles.card}>
        <h2>Step-by-step guide</h2>
        <ol className={styles.stepsList}>
          {STEPS.map((step, index) => (
            <li key={step.title} className={styles.stepItem}>
              <span className={styles.stepNum} aria-hidden>
                {index + 1}
              </span>
              <div className={styles.stepBody}>
                <strong>{step.title}</strong>
                <p>{step.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </article>

      <article className={styles.card}>
        <h2>What StopNCII covers — and next steps</h2>
        <ul className={styles.checklist}>
          <li>
            <strong>Participating platforms:</strong> Meta (Instagram, Facebook,
            Threads), TikTok, Reddit, Snapchat, X, Bluesky, and Microsoft check uploads
            against StopNCII hashes.
          </li>
          <li>
            <strong>Outside participating platforms:</strong> StopNCII cannot remove
            copies on non-participating sites or search results. Use{' '}
            <strong>Scan &amp; Report</strong> for platform forms and Google Search NCII
            removal links.
          </li>
          <li>
            <strong>Before reporting:</strong> Consider encrypting screenshots, URLs, and
            timestamps in your <strong>Evidence Vault</strong> so you keep a protected
            record.
          </li>
        </ul>

        <div className={styles.inlineLinks}>
          <Link to={WebRoutes.scan} className={styles.secondaryLink}>
            Go to Scan &amp; Report
          </Link>
          <Link to={WebRoutes.evidence} className={styles.secondaryLink}>
            Open Evidence Vault
          </Link>
          <Link to={WebRoutes.assistant} className={styles.secondaryLink}>
            Ask Daily Notes AI
          </Link>
        </div>

        <p className={styles.footnote}>
          Need to leave quickly? Tap <strong>×</strong> in the top bar or press{' '}
          <strong>Esc</strong> twice to return immediately to Daily Notes.
        </p>
      </article>
    </section>
  );
}
