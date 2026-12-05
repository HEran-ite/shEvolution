/** Owner: Hiwot — FE-14 / FE-15 / FE-16 · see docs/features/F4-sos.md */
import { useTranslation } from 'react-i18next';

export function SosPage() {
  const { t } = useTranslation();
  return (
    <section className="page">
      <h1>{t('sos.title')}</h1>
      <p>{t('sos.body')}</p>
    </section>
  );
}
