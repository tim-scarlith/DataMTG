'use client';

import Link from 'next/link';
import CardLists from './CardLists';
import { metaUse } from '@/lib/archetypes';
import { useI18n } from '@/lib/i18n';
import type { MetaDeck } from '@/lib/reference';

const SHOWN = 6;

// Tournament decks that play a card in the main deck, each with its newest list
export default function MetaDecks({ card, formats }: { card: string; formats: string[] }) {
  const { t } = useI18n();

  return formats.map((format) => {
    const uses = metaUse(format, card);
    if (!uses) return null;
    if (!uses.length) return <p key={format} className="muted small">{t('metaNone', { format })}</p>;

    const item = ({ deck, lists }: { deck: MetaDeck; lists: number }) => (
      <details key={deck.name}>
        <summary>{deck.name} ({lists}/{deck.lists.length})</summary>
        <CardLists list={deck.lists[0]} highlight={card} />
        <Link href={`/meta?format=${format}&deck=${encodeURIComponent(deck.name)}`}>
          {t('allLists', { count: deck.lists.length })}
        </Link>
      </details>
    );

    return (
      <div key={format} className="meta small">
        <b>{t('metaDecks')}</b>
        {uses.slice(0, SHOWN).map(item)}
        {uses.length > SHOWN && (
          <details>
            <summary>{t('moreDecks', { count: uses.length - SHOWN })}</summary>
            {uses.slice(SHOWN).map(item)}
          </details>
        )}
        <p className="muted">{t('metaOpen')} {t('metaHint', { format })}</p>
      </div>
    );
  });
}
