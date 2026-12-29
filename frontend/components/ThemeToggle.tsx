'use client';

import { useEffect, useState } from 'react';
import { useI18n } from '@/lib/i18n';

export default function ThemeToggle() {
  const { t } = useI18n();
  const [dark, setDark] = useState(false);

  // The script in layout.tsx sets the theme before the first paint
  useEffect(() => setDark(document.documentElement.dataset.theme === 'dark'), []);

  function toggle() {
    const theme = dark ? 'light' : 'dark';
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('theme', theme);
    setDark(!dark);
  }

  const label = t(dark ? 'lightMode' : 'darkMode');
  return <button onClick={toggle} aria-label={label} title={label}>{dark ? '☀' : '☾'}</button>;
}
