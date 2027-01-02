'use client';

import { useId, useState, type FormEvent, type ReactNode } from 'react';
import { useI18n } from '@/lib/i18n';
import type { PickedCard } from '@/lib/session';
import { cardKey } from '@/lib/stats';
import type { DeckCard } from '@/lib/types';

interface Props {
  title: string;
  cards: PickedCard[];
  onChange: (cards: PickedCard[]) => void;
  suggestions: string[];
  askCopies?: boolean;
  deckOnly?: boolean; // cards and copies come from the decklist
  deckCards?: DeckCard[];
  details?: (name: string) => ReactNode; // shown under each card
}

const MAX_COPIES = 4;

export default function CardPicker({ title, cards, onChange, suggestions, askCopies, deckOnly, deckCards, details }: Props) {
  const { t } = useI18n();
  const listId = useId();
  const [name, setName] = useState('');

  const known = new Set([...suggestions, ...(deckCards ?? []).map((card) => card.name)].map(cardKey));

  function addCard(value: string) {
    const clean = value.trim();
    if (!clean || cards.some((card) => cardKey(card.name) === cardKey(clean))) return;
    const inDeck = deckCards?.find((card) => cardKey(card.name) === cardKey(clean));
    onChange([...cards, { name: clean, copies: inDeck?.count ?? MAX_COPIES }]);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    addCard(name);
    setName('');
  }

  return (
    <section className="card stack">
      <h2>{title}</h2>
      {!deckOnly && <form className="row" onSubmit={submit}>
        <input
          className="grow"
          list={listId}
          value={name}
          placeholder={t('cardName')}
          aria-label={`${title}: ${t('cardName')}`}
          onChange={(event) => setName(event.target.value)}
        />
        <datalist id={listId}>
          {suggestions.map((item) => <option key={item} value={item} />)}
        </datalist>
        <button>{t('add')}</button>
      </form>}
      {deckOnly && !deckCards && <p className="muted">{t('chooseDeck')}</p>}
      {deckCards && (
        <select value="" aria-label={t('addFromDeck')} onChange={(event) => addCard(event.target.value)}>
          <option value="">{t('addFromDeck')}</option>
          {deckCards.map((card) => <option key={card.name} value={card.name}>{card.count} {card.name}</option>)}
        </select>
      )}
      <ul className="picked">
        {cards.map((card) => (
          <li key={card.name}>
            <span className="grow">
              {deckOnly && `${card.copies}× `}{card.name}
              {!known.has(cardKey(card.name)) && <small className="error unknown">{t('unknownCard')}</small>}
              {details?.(card.name)}
            </span>
            {askCopies && (
              <select
                aria-label={`${t('copies')}: ${card.name}`}
                value={card.copies}
                onChange={(event) =>
                  onChange(cards.map((c) => (c === card ? { ...c, copies: Number(event.target.value) } : c)))
                }
              >
                {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}×</option>)}
              </select>
            )}
            <button aria-label={`${t('remove')} ${card.name}`} onClick={() => onChange(cards.filter((c) => c !== card))}>
              ✕
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
