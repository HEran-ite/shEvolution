import { NavLink, Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { APP_PUBLIC_NAME, WebRoutes } from '@biruh-enat/shared';
import { useAuth } from '../features/auth/hooks/useAuth';
import { QuickExitButton } from './QuickExitButton';

export function AppShell() {
  const { t } = useTranslation();
  const { isAuthenticated, user } = useAuth();

  const primaryNav = [
    { to: WebRoutes.home, label: t('nav.home') },
    { to: WebRoutes.assistant, label: t('nav.assistant') },
    { to: WebRoutes.exposure, label: t('nav.exposure') },
    { to: WebRoutes.evidence, label: t('nav.evidence') },
    { to: WebRoutes.settings, label: t('nav.settings') },
  ];

  const mobileNav = [
    { to: WebRoutes.home, label: t('nav.home'), icon: '⌂' },
    { to: WebRoutes.assistant, label: t('nav.assistant'), icon: '✦' },
    { to: WebRoutes.exposure, label: t('nav.exposure'), icon: '◎' },
    { to: WebRoutes.evidence, label: t('nav.evidence'), icon: '▣' },
    { to: WebRoutes.settings, label: t('nav.settings'), icon: '⚙' },
  ];

  return (
    <div className="shell">
      <header className="shell__header">
        <div className="shell__header-inner">
          <div className="shell__brand">
            <NavLink to={WebRoutes.home} className="shell__logo">
              <span className="shell__logo-mark" aria-hidden>
                ✦
              </span>
              <span className="shell__logo-text">{APP_PUBLIC_NAME}</span>
            </NavLink>
          </div>

          <nav className="shell__desktop-nav" aria-label="Primary">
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
            {isAuthenticated ? (
              <NavLink
                to={WebRoutes.settings}
                className="shell__account"
                title={user?.email}
              >
                {t('common.account')}
              </NavLink>
            ) : (
              <NavLink
                to={WebRoutes.login}
                className="shell__account shell__account--signin"
              >
                {t('common.signIn')}
              </NavLink>
            )}
            <span className="shell__private" role="status">
              <span aria-hidden>🔒</span> {t('common.private')}
            </span>
            <QuickExitButton />
          </div>
        </div>
      </header>

      <main className="shell__main">
        <Outlet />
      </main>

      <nav className="shell__mobile-nav" aria-label="Mobile">
        {mobileNav.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              `shell__mobile-link${isActive ? ' is-active' : ''}`
            }
            end={item.to === WebRoutes.home}
          >
            <span aria-hidden>{item.icon}</span>
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>

      <style>{shellCss}</style>
    </div>
  );
}

const shellCss = `
.shell {
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
  background: var(--color-bg);
  color: var(--color-on-surface);
}
.shell__header {
  position: sticky;
  top: 0;
  z-index: 20;
  background: color-mix(in srgb, var(--color-surface-lowest) 95%, transparent);
  border-bottom: 1px solid var(--color-outline-variant);
  backdrop-filter: blur(8px);
}
.shell__header-inner {
  max-width: var(--max-app-width);
  margin: 0 auto;
  height: 4rem;
  padding: 0 var(--space-4);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
}
.shell__brand {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  min-width: 0;
}
.shell__logo {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  text-decoration: none;
  color: inherit;
}
.shell__logo-mark {
  width: 2.25rem;
  height: 2.25rem;
  border-radius: var(--radius-full);
  background: linear-gradient(135deg, var(--color-secondary), var(--color-primary));
  color: #fff;
  border: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.shell__logo-text {
  font-family: var(--font-display);
  font-size: 1.35rem;
  font-weight: 700;
  color: var(--color-primary);
}
.shell__desktop-nav {
  display: none;
  align-items: center;
  gap: 0.25rem;
}
.shell__nav-pill {
  padding: 0.5rem 0.9rem;
  border-radius: var(--radius-full);
  text-decoration: none;
  color: var(--color-muted);
  font-size: 0.875rem;
  font-weight: 600;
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
  height: 2.25rem;
  padding: 0 0.75rem;
  border-radius: var(--radius-full);
  border: 1px solid var(--color-outline-variant);
  background: var(--color-surface-lowest);
  color: var(--color-primary);
  text-decoration: none;
  font-size: 0.75rem;
  font-weight: 600;
  align-items: center;
  white-space: nowrap;
}
.shell__account--signin {
  background: var(--color-primary);
  color: #fff;
  border-color: transparent;
}
.shell__private {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  height: 2.25rem;
  padding: 0 0.75rem;
  border-radius: var(--radius-full);
  background: var(--color-privacy-container);
  color: var(--color-on-privacy-container);
  border: 1px solid var(--color-privacy-border);
  font-size: 0.75rem;
  font-weight: 600;
}
.shell__main {
  flex: 1;
  width: 100%;
  max-width: var(--max-app-width);
  margin: 0 auto;
  padding: var(--space-5) var(--space-4) 6rem;
}
.shell__mobile-nav {
  position: fixed;
  bottom: 0;
  inset-inline: 0;
  z-index: 30;
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  background: var(--color-surface-lowest);
  border-top: 1px solid var(--color-outline-variant);
  padding: 0.4rem 0.5rem calc(0.4rem + env(safe-area-inset-bottom));
}
.shell__mobile-link {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.15rem;
  padding: 0.35rem 0.25rem;
  text-decoration: none;
  color: var(--color-muted);
  font-size: 0.7rem;
  font-weight: 600;
}
.shell__mobile-link.is-active {
  color: var(--color-primary);
}
@media (min-width: 1024px) {
  .shell__desktop-nav { display: flex; }
  .shell__mobile-nav { display: none; }
  .shell__main { padding-bottom: var(--space-6); }
}
`;
