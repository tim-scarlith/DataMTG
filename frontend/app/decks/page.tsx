'use client';

import { useState, type FormEvent } from 'react';
import AppShell from '@/components/AppShell';
import { parseDecklist } from '@/lib/decklist';
import { useI18n } from '@/lib/i18n';
import { useSession } from '@/lib/session';
import type { DeckCard } from '@/lib/types';

const total = (cards: DeckCard[]) => cards.reduce((sum, card) => sum + card.count, 0);
const lines = (cards: DeckCard[]) => cards.map((card) => `${card.count} ${card.name}`).join('\n');

export default function DecksPage() {
  return <AppShell><Decks /></AppShell>;
}

function Decks() {
  const { t } = useI18n();
  const { decks, add, remove } = useSession();
  const [error, setError] = useState('');

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const { main, side, errors } = parseDecklist(String(data.get('list')));
    if (errors.length) return setError(`${t('deckErrors')} ${errors.join(' | ')}`);
    if (!main.length) return setError(t('deckEmpty'));
    try {
      await add('decks', { id: crypto.randomUUID(), name: String(data.get('name')).trim(), main, side });
      form.reset();
      setError('');
    } catch {
      setError(t('errorGeneric'));
    }
  }

  function removeDeck(id: string) {
    if (confirm(t('confirmDelete'))) remove('decks', id).catch(() => setError(t('errorGeneric')));
  }

  return (
    <div className="grid-2">
      <section className="card stack">
        <h1>{t('newDeck')}</h1>
        <form className="stack" onSubmit={save}>
          <label>{t('deckName')}<input name="name" maxLength={100} pattern=".*\S.*" required /></label>
          <label>
            {t('decklist')}
            <textarea name="list" rows={14} required />
          </label>
          <p className="muted small">{t('decklistHint')}</p>
          {error && <p role="alert" className="error">{error}</p>}
          <button className="primary">{t('save')}</button>
        </form>
      </section>
      <section className="card stack">
        <h2>{t('decks')}</h2>
        {!decks.length && <p className="muted">{t('noDecks')}</p>}
        <ul className="matches">
          {decks.map((deck) => (
            <li key={deck.id}>
              <details>
                <summary>
                  <b className="grow">{deck.name}</b>
                  <span className="muted small">{total(deck.main)} + {total(deck.side)}</span>
                </summary>
                <div className="stack detail">
                  <h3>{t('main')}</h3>
                  <p className="decklist">{lines(deck.main)}</p>
                  {deck.side.length > 0 && <><h3>{t('side')}</h3><p className="decklist">{lines(deck.side)}</p></>}
                  <button className="danger" onClick={() => removeDeck(deck.id)}>{t('delete')}</button>
                </div>
              </details>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
