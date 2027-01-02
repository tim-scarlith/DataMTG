'use client';

import { diffCards, toText, total } from '@/lib/decks';
import { useI18n } from '@/lib/i18n';
import type { Deck, DeckCard } from '@/lib/types';

// Versions of a deck, newest first, with the cards that changed
export default function DeckHistory({ deck }: { deck: Deck }) {
  const { t, locale } = useI18n();

  const changes = (title: string, cards: DeckCard[]) =>
    cards.length > 0 && (
      <p>
        <b>{title}:</b>{' '}
        {cards.map((card) => `${card.count > 0 ? '+' : '−'}${Math.abs(card.count)} ${card.name}`).join(', ')}
      </p>
    );

  return (
    <section className="card stack">
      <h2>{t('history')}</h2>
      <ul className="matches">
        {deck.versions.map((version, i) => {
          const previous = deck.versions[i - 1];
          return (
            <li key={version.number}>
              <details>
                <summary>
                  <b className="grow">{t('versionLabel')} {version.number}</b>
                  <span className="muted small">
                    {new Date(version.savedAt).toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' })} ·{' '}
                    {total(version.main)} + {total(version.side)}
                  </span>
                </summary>
                <p className="decklist detail">{toText(version)}</p>
              </details>
              <div className="detail small">
                {previous ? (
                  <>
                    {changes(t('main'), diffCards(previous.main, version.main))}
                    {changes(t('side'), diffCards(previous.side, version.side))}
                  </>
                ) : <p className="muted">{t('firstVersion')}</p>}
              </div>
            </li>
          );
        }).reverse()}
      </ul>
    </section>
  );
}
