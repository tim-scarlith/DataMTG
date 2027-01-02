'use client';

import { useState } from 'react';
import { playedFrom } from '@/lib/decks';
import { useI18n } from '@/lib/i18n';
import { useSession } from '@/lib/session';
import type { Match } from '@/lib/types';

// Deletes the given matches played on a day or later
export default function DeleteFromDate({ matches }: { matches: Match[] }) {
  const { t, locale } = useI18n();
  const { removeMatches } = useSession();
  const [day, setDay] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const found = playedFrom(matches, day);

  async function remove() {
    const date = new Date(`${day}T00:00`).toLocaleDateString(locale, { dateStyle: 'long' });
    if (!confirm(t('confirmDeleteFrom', { count: found.length, date }))) return;
    setBusy(true);
    setError(false);
    try {
      await removeMatches(found.map((match) => match.id));
      setDay('');
    } catch {
      setError(true);
    }
    setBusy(false);
  }

  return (
    <div className="stack">
      <div className="row">
        <label className="inline">
          {t('deleteFrom')}
          <input type="date" max="9999-12-31" value={day} disabled={busy} onChange={(event) => setDay(event.target.value)} />
        </label>
        {found.length > 0 && (
          <button className="danger" disabled={busy} onClick={remove}>{t('deleteCount', { count: found.length })}</button>
        )}
      </div>
      {day && !found.length && <p className="muted small">{t('noneFrom')}</p>}
      {error && <p role="alert" className="error">{t('errorGeneric')}</p>}
    </div>
  );
}
