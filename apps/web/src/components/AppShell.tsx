import { NavLink, Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { APP_PUBLIC_NAME, WebRoutes } from '@biruh-enat/shared';
import { useAuth } from '../features/auth/hooks/useAuth';
import { QuickExitButton } from './QuickExitButton';
import { RouteAnnouncer } from './RouteAnnouncer';
import {
  NavIconAssistant,
  NavIconEvidence,
  NavIconExposure,
  NavIconHome,
  NavIconSettings,
  NavIconStopNcii,
  NavIconSync,
} from './NavIcons';

export function AppShell() {
  const { t } = useTranslation();
  const { isAuthenticated, user } = useAuth();

  const primaryNav = [
    { to: WebRoutes.home, label: t('nav.home') },
    { to: WebRoutes.assistant, label: t('nav.assistant') },
    { to: WebRoutes.exposure, label: t('nav.exposure') },
    { to: WebRoutes.evidence, label: t('nav.evidence') },
    { to: WebRoutes.stopncii, label: t('nav.stopncii') },
    { to: WebRoutes.sos, label: t('nav.sync') },
    { to: WebRoutes.settings, label: t('nav.settings') },
  ];

  const mobileNav = [
    { to: WebRoutes.home, label: t('nav.home'), Icon: NavIconHome },
    { to: WebRoutes.assistant, label: t('nav.assistant'), Icon: NavIconAssistant },
    { to: WebRoutes.exposure, label: t('nav.exposure'), Icon: NavIconExposure },
    { to: WebRoutes.evidence, label: t('nav.evidence'), Icon: NavIconEvidence },
    { to: WebRoutes.stopncii, label: t('nav.stopncii'), Icon: NavIconStopNcii },
    { to: WebRoutes.sos, label: t('nav.sync'), Icon: NavIconSync },
    { to: WebRoutes.settings, label: t('nav.settings'), Icon: NavIconSettings },
  ];

  return (
    <div className="shell">
      <a href="#main-content" className="skip-link">
        {t('common.skipToContent')}
      </a>
      <RouteAnnouncer />

      <header className="shell__header">
        <div className="shell__header-inner">
          <div className="shell__brand">
            <NavLink
              to={WebRoutes.home}
              className="shell__logo"
              aria-label={t('shell.homeLogo')}
            >
              <span className="shell__logo-mark" aria-hidden="true">
                ✦
              </span>
              <span className="shell__logo-text">{APP_PUBLIC_NAME}</span>
            </NavLink>
          </div>

          <nav className="shell__desktop-nav" aria-label={t('nav.primaryAria')}>
            {primaryNav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `shell__nav-pill${isActive ? ' is-active' : ''}`
                }
                end={item.to === WebRoutes.home}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="shell__actions">
            {!isAuthenticated ? (
              <NavLink
                to={WebRoutes.login}
                className="shell__account shell__account--signin"
              >
                {t('common.signIn')}
              </NavLink>
            ) : null}
            <span
              className="shell__private"
              role="status"
              aria-label={t('shell.privateStatus')}
              title={user?.email}
            >
              <svg
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="5" y="11" width="14" height="10" rx="2" />
                <path d="M8 11V8a4 4 0 0 1 8 0v3" />
              </svg>
              {t('common.private')}
            </span>
            <QuickExitButton />
          </div>
        </div>
      </header>

      <main
        id="main-content"
        className="shell__main"
        tabIndex={-1}
        aria-label={t('common.mainContent')}
      >
        <Outlet />
      </main>

      <nav className="shell__mobile-nav" aria-label={t('nav.mobileAria')}>
        <div className="shell__mobile-dock">
          {mobileNav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `shell__mobile-link${isActive ? ' is-active' : ''}`
              }
              end={item.to === WebRoutes.home}
            >
              <>
                <span className="shell__mobile-icon" aria-hidden="true">
                  <item.Icon />
                </span>
                <span className="shell__mobile-label">{item.label}</span>
              </>
            </NavLink>
          ))}
        </div>
      </nav>

      <style>{shellCss}</style>
    </div>
  );
}

const shellCss = `
.skip-link {
  position: absolute;
  left: 0.75rem;
  top: 0.75rem;
  z-index: 100;
  padding: 0.65rem 1rem;
  border-radius: var(--radius-full);
  background: var(--color-primary);
  color: #fff;
  font-weight: 650;
  font-size: 0.875rem;
  text-decoration: none;
  transform: translateY(-200%);
  transition: transform 120ms ease;
}
.skip-link:focus,
.skip-link:focus-visible {
  transform: translateY(0);
  outline: 3px solid #fff;
  outline-offset: 2px;
}
.shell {
  position: relative;
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
  color: var(--color-on-surface);
  background:
    radial-gradient(120% 80% at 50% -10%, rgb(124 58 237 / 10%), transparent 55%),
    radial-gradient(90% 50% at 100% 20%, rgb(36 99 88 / 6%), transparent 45%),
    var(--color-bg);
}
.shell__main:focus {
  outline: none;
}
.shell__main:focus-visible {
  outline: 3px solid var(--color-primary);
  outline-offset: 2px;
}
.shell__header {
  position: sticky;
  top: 0;
  z-index: 20;
  background: color-mix(in srgb, var(--color-surface-lowest) 82%, transparent);
  border-bottom: 1px solid color-mix(in srgb, var(--color-outline-variant) 70%, transparent);
  backdrop-filter: blur(14px) saturate(1.2);
  -webkit-backdrop-filter: blur(14px) saturate(1.2);
}
.shell__header-inner {
  max-width: var(--max-app-width);
  margin: 0 auto;
  min-height: 3.75rem;
  padding: 0.55rem max(var(--space-3), env(safe-area-inset-right)) 0.55rem max(var(--space-3), env(safe-area-inset-left));
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
}
@media (min-width: 480px) {
  .shell__header-inner {
    min-height: 4rem;
    padding-inline: var(--space-4);
  }
}
.shell__brand {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  min-width: 0;
  flex: 1;
}
.shell__logo {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  text-decoration: none;
  color: inherit;
  min-width: 0;
}
.shell__logo-mark {
  width: 2.5rem;
  height: 2.5rem;
  border-radius: var(--radius-full);
  background: linear-gradient(145deg, var(--color-secondary), var(--color-primary));
  color: #fff;
  border: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  box-shadow: 0 6px 16px rgb(109 40 217 / 22%);
  font-size: 1rem;
}
.shell__logo:active .shell__logo-mark {
  transform: scale(0.96);
}
.shell__logo-text {
  font-family: var(--font-display);
  font-size: clamp(1.15rem, 4.2vw, 1.4rem);
  font-weight: 700;
  color: var(--color-primary);
  letter-spacing: -0.02em;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.shell__desktop-nav {
  display: none;
  align-items: center;
  gap: 0.2rem;
}
.shell__nav-pill {
  padding: 0.45rem 0.75rem;
  border-radius: var(--radius-full);
  text-decoration: none;
  color: var(--color-muted);
  font-size: 0.875rem;
  font-weight: 600;
  transition: background 160ms ease, color 160ms ease;
}
.shell__nav-pill:hover {
  background: color-mix(in srgb, var(--color-lavender) 70%, transparent);
  color: var(--color-primary);
}
.shell__nav-pill.is-active {
  background: var(--color-lavender);
  color: var(--color-on-secondary-container);
  border: 1px solid var(--color-outline-variant);
}
.shell__actions {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  flex-shrink: 0;
}
.shell__account {
  display: inline-flex;
  height: 2.4rem;
  padding: 0 0.9rem;
  border-radius: var(--radius-full);
  border: 1px solid var(--color-outline-variant);
  background: var(--color-surface-lowest);
  color: var(--color-primary);
  text-decoration: none;
  font-size: 0.75rem;
  font-weight: 650;
  align-items: center;
  white-space: nowrap;
}
.shell__account--signin {
  background: var(--color-primary);
  color: #fff;
  border-color: transparent;
  box-shadow: 0 4px 12px rgb(109 40 217 / 22%);
}
.shell__private {
  display: none;
  align-items: center;
  gap: 0.4rem;
  height: 2.4rem;
  padding: 0 0.85rem;
  border-radius: var(--radius-full);
  background: var(--color-privacy-container);
  color: var(--color-on-privacy-container);
  border: 1px solid var(--color-privacy-border);
  font-size: 0.72rem;
  font-weight: 650;
  letter-spacing: 0.01em;
}
@media (min-width: 420px) {
  .shell__private { display: inline-flex; }
}
.shell__main {
  flex: 1;
  width: 100%;
  max-width: var(--max-app-width);
  margin: 0 auto;
  padding:
    var(--space-4)
    max(var(--space-3), env(safe-area-inset-left))
    calc(5.75rem + env(safe-area-inset-bottom))
    max(var(--space-3), env(safe-area-inset-right));
}
@media (min-width: 480px) {
  .shell__main {
    padding-top: var(--space-5);
    padding-inline: var(--space-4);
  }
}

/* —— Floating mobile dock —— */
.shell__mobile-nav {
  position: fixed;
  bottom: 0;
  inset-inline: 0;
  z-index: 30;
  display: flex;
  justify-content: center;
  pointer-events: none;
  padding:
    0
    max(0.65rem, env(safe-area-inset-left))
    calc(0.55rem + env(safe-area-inset-bottom))
    max(0.65rem, env(safe-area-inset-right));
}
.shell__mobile-dock {
  pointer-events: auto;
  width: min(100%, 28rem);
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 0.05rem;
  padding: 0.4rem 0.25rem 0.35rem;
  border-radius: 1.4rem;
  background: color-mix(in srgb, var(--color-surface-lowest) 92%, transparent);
  border: 1px solid color-mix(in srgb, var(--color-outline-variant) 70%, transparent);
  box-shadow:
    0 12px 32px rgb(30 22 51 / 14%),
    0 2px 8px rgb(30 22 51 / 6%),
    inset 0 1px 0 rgb(255 255 255 / 80%);
  backdrop-filter: blur(18px) saturate(1.25);
  -webkit-backdrop-filter: blur(18px) saturate(1.25);
}
.shell__mobile-link {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-width: 0;
  gap: 0.2rem;
  min-height: 2.75rem;
  min-height: 44px;
  padding: 0.35rem 0.05rem 0.3rem;
  border-radius: 1rem;
  text-decoration: none;
  color: #8a829c;
  transition: color 160ms ease, background 160ms ease, transform 160ms ease;
  -webkit-tap-highlight-color: transparent;
}
.shell__mobile-link:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}
.shell__mobile-icon {
  display: grid;
  place-items: center;
  width: 2.1rem;
  height: 2.1rem;
  border-radius: 0.8rem;
  color: inherit;
  transition: background 160ms ease, color 160ms ease, transform 160ms ease;
}
.shell__mobile-icon svg {
  width: 1.25rem;
  height: 1.25rem;
  stroke-width: 1.6;
}
.shell__mobile-label {
  font-family: var(--font-sans);
  font-size: 0.6rem;
  font-weight: 500;
  letter-spacing: 0;
  line-height: 1.1;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.shell__mobile-link:active {
  transform: scale(0.97);
}
.shell__mobile-link.is-active {
  color: var(--color-primary);
}
.shell__mobile-link.is-active .shell__mobile-icon {
  background: color-mix(in srgb, var(--color-lavender) 85%, #fff);
  color: var(--color-primary);
}
.shell__mobile-link.is-active .shell__mobile-label {
  color: var(--color-primary);
  font-weight: 500;
}
@media (min-width: 1024px) {
  .shell__desktop-nav { display: flex; }
  .shell__mobile-nav { display: none; }
  .shell__main {
    padding-bottom: var(--space-6);
    padding-inline: var(--space-5);
  }
}
`;
