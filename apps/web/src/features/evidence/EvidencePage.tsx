/** Owner: Zeni — FE-11 / FE-12 · see docs/features/F2-evidence.md */
import { useTranslation } from 'react-i18next';

export function EvidencePage() {
  const { t } = useTranslation();
  return (
    <section className="page">
      <h1>{t('evidence.title')}</h1>
      <p>{t('evidence.body')}</p>
    </section>
  );
}
