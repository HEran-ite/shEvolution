/** Owner: Zeni — FE shell home */
import { Link } from 'react-router-dom';
import { APP_PUBLIC_NAME, WebRoutes } from '@biruh-enat/shared';

const tools = [
  {
    to: WebRoutes.assistant,
    title: 'Talk to your AI companion',
    body: 'Ask about digital safety, your rights, or evidence.',
    cta: 'Open Assistant',
  },
  {
    to: WebRoutes.exposure,
    title: 'Exposure Chain',
    body: 'See how public posts can reveal more than intended.',
    cta: 'Explore',
  },
  {
    to: WebRoutes.evidence,
    title: 'Evidence Vault',
    body: 'Encrypted screenshots and court-ready packs.',
    cta: 'Open vault',
  },
  {
    to: WebRoutes.scan,
    title: 'Scan & Report',
    body: 'Prepare takedown help for harmful content.',
    cta: 'Review',
  },
  {
    to: WebRoutes.stopncii,
    title: 'StopNCII Guide',
    body: 'Step-by-step help to protect intimate images on stopncii.org.',
    cta: 'Read guide',
  },
];

export function HomePage() {
  return (
    <section className="home">
      <div className="home__hero">
        <Link to={WebRoutes.assistant} className="home__orb" aria-label="Talk to AI Assistant">
          <span aria-hidden>✦</span>
          <strong>Daily Notes AI</strong>
          <em>Tap to chat</em>
        </Link>
        <div className="home__copy">
          <p className="home__hello">Hi sister!</p>
          <h1>Your space. Your voice. Your safety.</h1>
          <p>
            Everything here stays under your control. Nothing is shared, scanned,
            or sent without your permission.
          </p>
          <span className="home__lock">🔒 You&apos;re in control</span>
        </div>
      </div>

      <div className="home__tools">
        <h2>Explore your tools</h2>
        <div className="home__grid">
          {tools.map((t) => (
            <Link key={t.to} to={t.to} className="home__card">
              <h3>{t.title}</h3>
              <p>{t.body}</p>
              <span>{t.cta} →</span>
            </Link>
          ))}
        </div>
      </div>

      <p className="home__foot">
        {APP_PUBLIC_NAME} — Your space. Your voice. Your safety.
      </p>

      <style>{`
        .home { display: flex; flex-direction: column; gap: 1.35rem; min-width: 0; }
        .home__hero {
          display: grid; gap: 1.25rem; align-items: center;
          padding: 1.25rem; border-radius: 22px;
          border: 1px solid color-mix(in srgb, var(--color-outline-variant) 80%, transparent);
          background:
            radial-gradient(90% 80% at 15% 0%, rgb(124 58 237 / 12%), transparent 50%),
            linear-gradient(145deg, var(--color-lavender), #fff 55%, var(--color-surface-low));
          box-shadow: var(--shadow-md);
        }
        @media (min-width: 480px) {
          .home { gap: 1.75rem; }
          .home__hero { padding: 1.5rem; border-radius: 24px; gap: 1.5rem; }
        }
        .home__orb {
          width: min(9.5rem, 42vw); height: min(9.5rem, 42vw); margin: 0 auto; border-radius: 9999px;
          display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 0.25rem;
          text-decoration: none; color: #fff;
          background: linear-gradient(145deg, var(--color-secondary), var(--color-primary));
          box-shadow: var(--shadow-glow);
          outline: 8px solid color-mix(in srgb, var(--color-surface-container) 85%, transparent);
          transition: transform 200ms cubic-bezier(0.2, 0.8, 0.2, 1), box-shadow 200ms ease;
          -webkit-tap-highlight-color: transparent;
        }
        .home__orb:active { transform: scale(0.97); }
        .home__orb span { font-size: clamp(1.5rem, 6vw, 1.85rem); }
        .home__orb strong { font-size: clamp(0.68rem, 2.8vw, 0.78rem); letter-spacing: 0.01em; text-align: center; padding: 0 0.4rem; }
        .home__orb em {
          font-style: normal; font-size: 0.68rem; font-weight: 650;
          background: #fff; color: var(--color-primary);
          padding: 0.18rem 0.65rem; border-radius: 9999px;
        }
        .home__copy { text-align: center; min-width: 0; }
        .home__hello {
          margin: 0; font-family: var(--font-cursive); font-size: clamp(1.15rem, 4vw, 1.45rem); color: var(--color-secondary);
        }
        .home__copy h1 {
          margin: 0.35rem 0; font-family: var(--font-display);
          font-size: clamp(1.45rem, 6.5vw, 2.6rem); color: var(--color-primary); line-height: 1.12;
          letter-spacing: -0.02em; text-wrap: balance;
        }
        .home__copy p { margin: 0; color: var(--color-muted); font-size: clamp(0.88rem, 3.4vw, 0.92rem); line-height: 1.45; }
        .home__lock {
          display: inline-flex; margin-top: 0.85rem; padding: 0.4rem 0.8rem;
          border-radius: 9999px; border: 1px solid var(--color-privacy-border);
          background: var(--color-privacy-container); font-size: 0.75rem; font-weight: 650;
          color: var(--color-on-privacy-container);
        }
        .home__tools h2 {
          margin: 0 0 0.75rem; font-family: var(--font-display); color: var(--color-primary);
          font-size: clamp(1.15rem, 4vw, 1.4rem); letter-spacing: -0.01em;
        }
        .home__grid { display: grid; gap: 0.75rem; }
        .home__card {
          display: flex; flex-direction: column; gap: 0.35rem; padding: 1.05rem 1.1rem;
          border-radius: 18px;
          border: 1px solid color-mix(in srgb, var(--color-outline-variant) 85%, transparent);
          background: color-mix(in srgb, #fff 92%, transparent);
          text-decoration: none; color: inherit; box-shadow: var(--shadow-sm);
          min-width: 0;
          transition: transform 160ms ease, box-shadow 160ms ease, border-color 160ms ease;
          -webkit-tap-highlight-color: transparent;
        }
        .home__card:active { transform: scale(0.985); }
        .home__card h3 { margin: 0; color: var(--color-primary); font-size: 0.98rem; letter-spacing: -0.01em; }
        .home__card p { margin: 0; color: var(--color-muted); font-size: 0.86rem; line-height: 1.4; }
        .home__card span { color: var(--color-secondary); font-size: 0.82rem; font-weight: 650; }
        .home__foot { margin: 0.25rem 0 0; color: var(--color-muted); font-size: 0.8rem; text-align: center; }
        @media (min-width: 560px) {
          .home { gap: 1.5rem; }
          .home__hero { padding: 1.35rem; border-radius: 24px; }
          .home__orb { width: 10rem; height: 10rem; outline-width: 10px; }
        }
        @media (min-width: 640px) {
          .home__card:hover {
            box-shadow: var(--shadow-md);
            border-color: color-mix(in srgb, var(--color-secondary) 25%, var(--color-outline-variant));
          }
        }
        @media (min-width: 900px) {
          .home__hero { grid-template-columns: 1.2fr 0.8fr; gap: 1.5rem; padding: 1.5rem; }
          .home__copy { text-align: left; order: -1; }
          .home__orb { width: 10rem; height: 10rem; margin: 0; outline-width: 10px; }
          .home__grid { grid-template-columns: 1fr 1fr; }
          .home__foot { text-align: left; }
        }
      `}</style>
    </section>
  );
}
