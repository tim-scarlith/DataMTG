'use client';

import { useState, type FormEvent } from 'react';
import { parseDecklist } from '@/lib/decklist';
import { currentVersion, FORMATS, toText } from '@/lib/decks';
import { isTextKey, useI18n } from '@/lib/i18n';
import { ApiError, useSession, type DeckProblem } from '@/lib/session';
import type { Deck } from '@/lib/types';

// Creates a deck or edits an existing one
export default function DeckForm({ deck, onSaved }: { deck?: Deck; onSaved: (id: string) => void }) {
  const { t, locale } = useI18n();
  const { saveDeck } = useSession();
  const [format, setFormat] = useState(deck?.format ?? 'Modern');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [illegal, setIllegal] = useState<{ format: string; problems: DeckProblem[]; formats: string[] }>();

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const { main, side, errors } = parseDecklist(String(data.get('list')));
    setIllegal(undefined);
    if (errors.length) return setError(`${t('deckErrors')} ${errors.join(' | ')}`);
    if (!main.length) return setError(t('deckEmpty'));
    setError('');
    setBusy(true);
    const id = deck?.id ?? crypto.randomUUID();
    try {
      await saveDeck(id, { name: String(data.get('name')).trim(), format, main, side });
      onSaved(id);
    } catch (e) {
      const { status, body } = e instanceof ApiError ? e : { status: 0, body: {} };
      if (body.problems) setIllegal({ format, problems: body.problems, formats: body.legalFormats ?? [] });
      else setError(t(status === 503 ? 'legalityUnavailable' : 'errorGeneric'));
      setBusy(false);
    }
  }

  const describe = ({ code, ...params }: DeckProblem) => {
    const key = `problem_${code}`;
    return isTextKey(key) ? t(key, params) : code;
  };

  return (
    <form className="stack" onSubmit={save}>
      <label>{t('deckName')}<input name="name" placeholder={t('deckNameExample')} defaultValue={deck?.name} maxLength={100} pattern=".*\S.*" required /></label>
      <label>
        {t('format')}
        <select value={format} onChange={(event) => setFormat(event.target.value)}>
          {FORMATS.map((name) => <option key={name}>{name}</option>)}
        </select>
      </label>
      <label>
        {t('decklist')}
        <textarea name="list" rows={14} placeholder={t('decklistExample')} defaultValue={deck && toText(currentVersion(deck))} required />
      </label>
      <p className="muted small">{t('decklistHint')}</p>
      {error && <p role="alert" className="error">{error}</p>}
      {illegal && (
        <div role="alert" className="illegal stack">
          <b>{t('illegalDeck', { format: illegal.format })}</b>
          <ul>{illegal.problems.map((problem, i) => <li key={i}>{describe(problem)}</li>)}</ul>
          <p>
            {illegal.formats.length
              ? t('legalIn', { formats: new Intl.ListFormat(locale).format(illegal.formats) })
              : t('legalNowhere')}
          </p>
        </div>
      )}
      <button className="primary" disabled={busy}>{t(busy ? 'checking' : 'save')}</button>
    </form>
  );
}
