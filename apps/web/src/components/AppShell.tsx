import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { APP_PUBLIC_NAME, WebRoutes } from '@biruh-enat/shared';
import { QuickExitButton } from './QuickExitButton';
import {
  NavIconAssistant,
  NavIconEvidence,
  NavIconExposure,
  NavIconHome,
  NavIconSettings,
  NavIconStopNcii,
  NavIconSync,
} from './NavIcons';

const primaryNav = [
  { to: WebRoutes.home, label: 'Home' },
  { to: WebRoutes.assistant, label: 'Assistant' },
  { to: WebRoutes.exposure, label: 'Exposure' },
  { to: WebRoutes.evidence, label: 'Evidence' },
  { to: WebRoutes.stopncii, label: 'StopNCII' },
  { to: WebRoutes.sos, label: 'Sync' },
  { to: WebRoutes.settings, label: 'Settings' },
];

const mobileNav = [
  { to: WebRoutes.home, label: 'Home', Icon: NavIconHome },
  { to: WebRoutes.assistant, label: 'Assistant', Icon: NavIconAssistant },
  { to: WebRoutes.exposure, label: 'Exposure', Icon: NavIconExposure },
  { to: WebRoutes.evidence, label: 'Evidence', Icon: NavIconEvidence },
  { to: WebRoutes.stopncii, label: 'StopNCII', Icon: NavIconStopNcii },
  { to: WebRoutes.sos, label: 'Sync', Icon: NavIconSync },
  { to: WebRoutes.settings, label: 'Settings', Icon: NavIconSettings },
];

export function AppShell() {
  const { pathname } = useLocation();
  const onAssistant = pathname.startsWith(WebRoutes.assistant);
  const onExposure = pathname.startsWith(WebRoutes.exposure);
  const onStopNcii = pathname.startsWith(WebRoutes.stopncii);
  const contextual = onAssistant
    ? {
        title: 'Your AI companion',
        subtitle: null,
        status: 'Ready',
      }
    : onExposure
      ? {
          title: 'Your Exposure Chain',
          subtitle: 'See what your public information might reveal.',
          status: null as string | null,
        }
      : onStopNcii
        ? {
            title: 'StopNCII Guide',
            subtitle: 'Protect intimate media using on-device hashing.',
            status: 'Private',
          }
        : null;

  return (
    <div className="shell">
      <header className="shell__header">
        <div className="shell__header-inner">
          <div className="shell__brand">
            {contextual ? (
              <>
                <NavLink
                  to={WebRoutes.home}
                  className="shell__back"
                  aria-label="Back to Home"
                >
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden
                  >
                    <path d="M15 18 9 12l6-6" />
                  </svg>
                </NavLink>
                <div className="shell__titles">
                  <div className="shell__title-stack">
                    <span className="shell__page-title">{contextual.title}</span>
                    {contextual.subtitle ? (
                      <span className="shell__page-sub">{contextual.subtitle}</span>
                    ) : null}
                  </div>
                  {contextual.status ? (
                    <span className="shell__ready">
                      <span className="shell__ready-dot" aria-hidden />
                      {contextual.status}
                    </span>
                  ) : null}
                </div>
              </>
            ) : (
              <NavLink to={WebRoutes.home} className="shell__logo">
                <span className="shell__logo-mark" aria-hidden>
                  ✦
                </span>
                <span className="shell__logo-text">{APP_PUBLIC_NAME}</span>
              </NavLink>
            )}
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
            <span className="shell__private" role="status">
              <svg
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
              >
                <rect x="5" y="11" width="14" height="10" rx="2" />
                <path d="M8 11V8a4 4 0 0 1 8 0v3" />
              </svg>
              Private
            </span>
            <QuickExitButton />
          </div>
        </div>
      </header>

      <main className="shell__main">
        <Outlet />
      </main>

      <nav className="shell__mobile-nav" aria-label="Mobile">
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
                <span className="shell__mobile-icon" aria-hidden>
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
.shell__back, .shell__logo-mark {
  width: 2.5rem;
  height: 2.5rem;
  border-radius: var(--radius-full);
  background: var(--color-lavender);
  color: var(--color-primary);
  border: 1px solid color-mix(in srgb, var(--color-outline-variant) 80%, transparent);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  text-decoration: none;
  flex-shrink: 0;
  box-shadow: var(--shadow-sm);
  transition: transform 160ms ease, background 160ms ease;
}
.shell__back:active, .shell__logo:active .shell__logo-mark {
  transform: scale(0.96);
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
  background: linear-gradient(145deg, var(--color-secondary), var(--color-primary));
  color: #fff;
  border: none;
  box-shadow: 0 6px 16px rgb(109 40 217 / 22%);
  font-size: 1rem;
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
.shell__titles {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  min-width: 0;
}
.shell__title-stack {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.shell__page-title {
  font-weight: 650;
  font-size: clamp(0.95rem, 3.6vw, 1.05rem);
  color: var(--color-primary);
  letter-spacing: -0.01em;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.shell__page-sub {
  display: none;
  font-size: 0.75rem;
  color: var(--color-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
@media (min-width: 640px) {
  .shell__page-sub { display: block; }
}
.shell__ready {
  display: none;
  align-items: center;
  gap: 0.4rem;
  padding: 0.25rem 0.7rem;
  border-radius: var(--radius-full);
  background: var(--color-privacy-container);
  color: var(--color-on-privacy-container);
  border: 1px solid var(--color-privacy-border);
  font-size: 0.72rem;
  font-weight: 650;
}
.shell__ready-dot {
  width: 0.4rem;
  height: 0.4rem;
  border-radius: 50%;
  background: var(--color-privacy);
  box-shadow: 0 0 0 3px rgb(36 99 88 / 18%);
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
  min-height: 3.4rem;
  padding: 0.35rem 0.05rem 0.3rem;
  border-radius: 1rem;
  text-decoration: none;
  color: #8a829c;
  transition: color 160ms ease, background 160ms ease, transform 160ms ease;
  -webkit-tap-highlight-color: transparent;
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

@media (min-width: 640px) {
  .shell__ready { display: inline-flex; }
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
