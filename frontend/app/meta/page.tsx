'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import AppShell from '@/components/AppShell';
import CardLists from '@/components/CardLists';
import { loadReference, META_FORMATS } from '@/lib/archetypes';
import { useI18n } from '@/lib/i18n';
import type { MetaDeck, Reference } from '@/lib/reference';

export default function MetaPage() {
  return <Suspense><Meta /></Suspense>;
}

// /meta lists every deck; /meta?deck=... shows the lists of one
function Meta() {
  const { t } = useI18n();
  const params = useSearchParams();
  const name = params.get('deck');
  const [format, setFormat] = useState(params.get('format') ?? META_FORMATS[0]);
  const [reference, setReference] = useState<Reference | null>();

  useEffect(() => {
    let active = true;
    setReference(undefined);
    loadReference(format).then((found) => active && setReference(found));
    return () => { active = false; };
  }, [format]);

  const deck = reference?.decks.find((item) => item.name === name);
  return (
    <AppShell back={name ? '/meta' : undefined} noUpload>
      {!reference ? <p role="status">{t(reference === null ? 'metaError' : 'loading')}</p>
        : deck ? <DeckLists key={deck.name} deck={deck} />
        : name ? <p>{t('deckNotFound')}</p>
        : <DeckIndex format={format} setFormat={setFormat} decks={reference.decks} />}
    </AppShell>
  );
}

const useDay = () => {
  const { locale } = useI18n();
  return (date: string) => new Date(`${date}T00:00`).toLocaleDateString(locale);
};

function DeckIndex({ format, setFormat, decks }: { format: string; setFormat: (format: string) => void; decks: MetaDeck[] }) {
  const { t } = useI18n();
  const day = useDay();
  const [search, setSearch] = useState('');
  const shown = decks.filter((deck) => deck.name.toLowerCase().includes(search.trim().toLowerCase()));

  return (
    <section className="card stack">
      <h1>{t('metaTitle', { format })}</h1>
      <p className="muted small">{t('metaSource')}</p>
      <div className="row">
        <input
          className="grow"
          type="search"
          value={search}
          placeholder={t('searchDeck')}
          aria-label={t('searchDeck')}
          onChange={(event) => setSearch(event.target.value)}
        />
        {META_FORMATS.length > 1 && (
          <select aria-label={t('format')} value={format} onChange={(event) => setFormat(event.target.value)}>
            {META_FORMATS.map((item) => <option key={item}>{item}</option>)}
          </select>
        )}
      </div>
      {!shown.length && <p className="muted">{t('noDecksFound')}</p>}
      <ul className="matches">
        {shown.map((deck) => (
          <li key={deck.name}>
            <Link className="deck-link" href={`/meta?format=${format}&deck=${encodeURIComponent(deck.name)}`}>
              <b className="grow">{deck.name}</b>
              <span className="muted small">{t('listCount', { count: deck.lists.length })} · {day(deck.lists[0].date)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

// The newest list first; the others open from the table
function DeckLists({ deck }: { deck: MetaDeck }) {
  const { t } = useI18n();
  const day = useDay();
  const [list, setList] = useState(deck.lists[0]);

  return (
    <div className="meta-deck">
      <section className="card stack">
        <div>
          <h1>{deck.name}</h1>
          <p>{list.player} · {list.event} · {t('place')}: {list.place}</p>
          <p className="muted small">{day(list.date)}{list === deck.lists[0] && ` · ${t('latest')}`}</p>
        </div>
        <CardLists list={list} />
        <a href={`https://mtgtop8.com/event?e=${list.eventId}&d=${list.id}`} target="_blank" rel="noreferrer">{t('viewSource')}</a>
      </section>
      <section className="card stack">
        <h2>{t('otherLists')} ({deck.lists.length})</h2>
        <div className="scroll">
          <table>
            <thead>
              <tr><th>{t('player')}</th><th>{t('event')}</th><th>{t('place')}</th><th>{t('date')}</th></tr>
            </thead>
            <tbody>
              {deck.lists.map((item) => (
                <tr key={item.id} aria-current={item === list || undefined}>
                  <td><button className="link" onClick={() => setList(item)}>{item.player}</button></td>
                  <td>{item.event}</td><td>{item.place}</td><td>{day(item.date)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
