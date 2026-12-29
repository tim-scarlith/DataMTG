'use client';

import { useI18n, type Locale } from '@/lib/i18n';

export default function LanguageSwitch() {
  const { locale, setLocale, t } = useI18n();
  return (
    <select
      className="language"
      aria-label={t('language')}
      value={locale}
      onChange={(event) => setLocale(event.target.value as Locale)}
    >
      <option value="es">Español</option>
      <option value="en">English</option>
    </select>
  );
}
