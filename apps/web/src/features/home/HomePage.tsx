/** Owner: Zeni — FE shell home */
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { APP_PUBLIC_NAME, WebRoutes } from '@biruh-enat/shared';
import { useAuth } from '../auth/hooks/useAuth';

export function HomePage() {
  const { t } = useTranslation();
  const { isAuthenticated } = useAuth();

  const tools = [
    {
      to: WebRoutes.assistant,
      title: t('home.tools.assistantTitle'),
      body: t('home.tools.assistantBody'),
      cta: t('home.tools.assistantCta'),
    },
    {
      to: WebRoutes.exposure,
      title: t('home.tools.exposureTitle'),
      body: t('home.tools.exposureBody'),
      cta: t('home.tools.exposureCta'),
    },
    {
      to: WebRoutes.evidence,
      title: t('home.tools.evidenceTitle'),
      body: t('home.tools.evidenceBody'),
      cta: t('home.tools.evidenceCta'),
    },
    {
      to: WebRoutes.scan,
      title: t('home.tools.scanTitle'),
      body: t('home.tools.scanBody'),
      cta: t('home.tools.scanCta'),
    },
    {
      to: WebRoutes.stopncii,
      title: t('home.tools.stopnciiTitle'),
      body: t('home.tools.stopnciiBody'),
      cta: t('home.tools.stopnciiCta'),
    },
  ];

  return (
    <section className="home">
      <div className="home__hero">
        <Link to={WebRoutes.assistant} className="home__orb" aria-label={t('home.orbAria')}>
          <span aria-hidden>✦</span>
          <strong>{t('home.orbTitle')}</strong>
          <em>{t('home.orbTap')}</em>
        </Link>
        <div className="home__copy">
          <p className="home__hello">{t('home.hello')}</p>
          <h1>{t('home.headline')}</h1>
          <p>{t('home.body')}</p>
          <span className="home__lock">🔒 {t('home.inControl')}</span>
          {!isAuthenticated ? (
            <p className="home__guest">
              <Link to={WebRoutes.login} className="home__signin">
                {t('common.signIn')}
              </Link>
              <span> · {t('home.guestHint')}</span>
            </p>
          ) : null}
        </div>
      </div>

      <div className="home__tools">
        <h2>{t('home.toolsHeading')}</h2>
        <div className="home__grid">
          {tools.map((tool) => (
            <Link key={tool.to} to={tool.to} className="home__card">
              <h3>{tool.title}</h3>
              <p>{tool.body}</p>
              <span>{tool.cta} →</span>
            </Link>
          ))}
        </div>
      </div>

      <p className="home__foot">{t('home.foot', { name: APP_PUBLIC_NAME })}</p>

      <style>{`
        .home { display: flex; flex-direction: column; gap: 1.25rem; min-width: 0; }
        .home__hero {
          display: grid; gap: 1.15rem; align-items: center;
          padding: 1.1rem; border-radius: 20px;
          border: 1px solid var(--color-outline-variant);
          background: linear-gradient(135deg, var(--color-lavender), #fff, var(--color-surface-low));
        }
        .home__orb {
          width: min(9rem, 42vw); height: min(9rem, 42vw); margin: 0 auto; border-radius: 9999px;
          display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 0.2rem;
          text-decoration: none; color: #fff;
          background: linear-gradient(135deg, var(--color-secondary), var(--color-primary));
          box-shadow: 0 12px 30px rgb(109 40 217 / 25%);
          outline: 8px solid var(--color-surface-container);
        }
        .home__orb span { font-size: clamp(1.5rem, 6vw, 2rem); }
        .home__orb strong { font-size: clamp(0.68rem, 2.8vw, 0.8rem); text-align: center; padding: 0 0.4rem; }
        .home__orb em {
          font-style: normal; font-size: 0.65rem; font-weight: 600;
          background: #fff; color: var(--color-primary);
          padding: 0.15rem 0.55rem; border-radius: 9999px;
        }
        .home__copy { text-align: center; min-width: 0; }
        .home__hello {
          margin: 0; font-family: var(--font-cursive); font-size: clamp(1.15rem, 4vw, 1.4rem); color: var(--color-secondary);
        }
        .home__copy h1 {
          margin: 0.35rem 0; font-family: var(--font-display);
          font-size: clamp(1.45rem, 6.5vw, 2.6rem); color: var(--color-primary); line-height: 1.15;
          text-wrap: balance;
        }
        .home__copy p { margin: 0; color: var(--color-muted); font-size: clamp(0.88rem, 3.4vw, 1rem); }
        .home__lock {
          display: inline-flex; margin-top: 0.75rem; padding: 0.35rem 0.75rem;
          border-radius: 9999px; border: 1px solid var(--color-outline-variant);
          background: #fff; font-size: 0.75rem; font-weight: 600; color: var(--color-primary);
        }
        .home__guest {
          margin: 0.75rem 0 0; font-size: 0.85rem; color: var(--color-muted);
        }
        .home__signin {
          display: inline-flex; align-items: center; padding: 0.35rem 0.85rem;
          border-radius: 9999px; background: var(--color-primary); color: #fff;
          text-decoration: none; font-weight: 600; font-size: 0.8rem;
        }
        .home__tools h2 {
          margin: 0 0 0.75rem; font-family: var(--font-display); color: var(--color-primary);
          font-size: clamp(1.15rem, 4vw, 1.4rem);
        }
        .home__grid { display: grid; gap: 0.75rem; }
        .home__card {
          display: flex; flex-direction: column; gap: 0.35rem; padding: 1rem 1.05rem;
          border-radius: 18px; border: 1px solid var(--color-outline-variant);
          background: #fff; text-decoration: none; color: inherit; box-shadow: var(--shadow-sm);
          min-width: 0;
        }
        .home__card h3 { margin: 0; color: var(--color-primary); font-size: 0.98rem; }
        .home__card p { margin: 0; color: var(--color-muted); font-size: 0.88rem; }
        .home__card span { color: var(--color-secondary); font-size: 0.85rem; font-weight: 600; }
        .home__foot { margin: 0; color: var(--color-muted); font-size: 0.82rem; }
        @media (min-width: 560px) {
          .home { gap: 1.5rem; }
          .home__hero { padding: 1.35rem; border-radius: 24px; }
          .home__orb { width: 10rem; height: 10rem; outline-width: 10px; }
        }
        @media (min-width: 900px) {
          .home__hero { grid-template-columns: 1.2fr 0.8fr; gap: 1.5rem; padding: 1.5rem; }
          .home__copy { text-align: left; order: -1; }
          .home__orb { margin: 0; }
          .home__grid { grid-template-columns: 1fr 1fr; }
        }
      `}</style>
    </section>
  );
}
