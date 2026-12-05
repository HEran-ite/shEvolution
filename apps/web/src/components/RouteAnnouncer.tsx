import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { WebRoutes } from '@biruh-enat/shared';

/** Announce route changes for screen reader users. */
export function RouteAnnouncer() {
  const { pathname } = useLocation();
  const { t } = useTranslation();
  const [message, setMessage] = useState('');
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const label = labelForPath(pathname, t);
    setMessage(t('common.navigatedTo', { page: label }));
  }, [pathname, t]);

  return (
    <div className="sr-only" aria-live="polite" aria-atomic="true" role="status">
      {message}
    </div>
  );
}

function labelForPath(
  pathname: string,
  t: (key: string) => string,
): string {
  if (pathname === WebRoutes.home || pathname === '/') return t('nav.home');
  if (pathname.startsWith(WebRoutes.assistant)) return t('nav.assistant');
  if (pathname.startsWith(WebRoutes.exposure)) return t('nav.exposure');
  if (pathname.startsWith(WebRoutes.evidence)) return t('nav.evidence');
  if (pathname.startsWith(WebRoutes.stopncii)) return t('nav.stopncii');
  if (pathname.startsWith(WebRoutes.sos)) return t('nav.sync');
  if (pathname.startsWith(WebRoutes.settings)) return t('nav.settings');
  if (pathname.startsWith(WebRoutes.login)) return t('common.signIn');
  return pathname;
}
