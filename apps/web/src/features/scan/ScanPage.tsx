/** FE-13 · see docs/features/F3-scan-takedown.md */
import { useTranslation } from 'react-i18next';

export function ScanPage() {
  const { t } = useTranslation();
  return (
    <section className="page">
      <h1>{t('scan.title')}</h1>
      <p>{t('scan.body')}</p>
    </section>
  );
}
