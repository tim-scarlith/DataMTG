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
        : <DeckIndex format={format} setFormat={setFormat} reference={reference} />}
    </AppShell>
  );
}

const useDay = () => {
  const { locale } = useI18n();
  return (date: string) => new Date(`${date}T00:00`).toLocaleDateString(locale);
};

const PERIODS = [10, 30] as const;

// Most played first in the period; the last 10 days by default
function DeckIndex({ format, setFormat, reference }: { format: string; setFormat: (format: string) => void; reference: Reference }) {
  const { t, locale } = useI18n();
  const day = useDay();
  const [period, setPeriod] = useState<number>(PERIODS[0]);
  const [search, setSearch] = useState('');
  const total = period === 10 ? reference.totalRecent : reference.total;
  const played = (deck: MetaDeck) => (period === 10 ? deck.recent : deck.played);
  const share = (deck: MetaDeck) =>
    (played(deck) / total).toLocaleString(locale, { style: 'percent', maximumFractionDigits: 1 });
  const shown = reference.decks
    .filter((deck) => played(deck) && deck.name.toLowerCase().includes(search.trim().toLowerCase()))
    .sort((a, b) => played(b) - played(a) || a.name.localeCompare(b.name));

  return (
    <section className="stack">
      <h1>{t('metaTitle', { format })}</h1>
      <p className="muted small">{t('metaSource', { count: total, days: period, date: day(reference.updated) })}</p>
      <div className="row">
        <label className="inline">
          {t('format')}
          <select value={format} onChange={(event) => setFormat(event.target.value)}>
            {META_FORMATS.map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>
        <label className="inline">
          {t('period')}
          <select value={period} onChange={(event) => setPeriod(Number(event.target.value))}>
            {PERIODS.map((days) => <option key={days} value={days}>{t('lastDays', { days })}</option>)}
          </select>
        </label>
        <input
          className="grow"
          type="search"
          value={search}
          placeholder={t('searchDeck')}
          aria-label={t('searchDeck')}
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>
      {!shown.length && <p className="muted">{t('noDecksFound')}</p>}
      <ul className="tiles">
        {shown.map((deck) => (
          <li key={deck.name}>
            <Link className="card meta-tile" href={`/meta?format=${format}&deck=${encodeURIComponent(deck.name)}`}>
              <DeckArt deck={deck} />
              <b>{deck.name}</b>
              <Colors colors={deck.colors} />
              <span className="small">{deck.top.map((card) => <span key={card}>{card}</span>)}</span>
              <span className="meta-share"><span className="muted small">{t('metaShare')}</span> <b>{share(deck)}</b> <span className="muted small">({played(deck)})</span></span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="muted small">{t('artCredit')}</p>
    </section>
  );
}

const DeckArt = ({ deck }: { deck: MetaDeck }) => deck.art
  ? <img className="art" src={deck.art} alt="" title={deck.artist ?? undefined} loading="lazy" />
  : <span className="art" />;

const Colors = ({ colors }: { colors: string }) => (
  <span className="colors">
    {[...(colors || 'C')].map((color) => (
      <img key={color} src={`https://svgs.scryfall.io/card-symbols/${color}.svg`} alt={color} width={18} height={18} />
    ))}
  </span>
);

// The newest list first; the others open from the table
function DeckLists({ deck }: { deck: MetaDeck }) {
  const { t } = useI18n();
  const day = useDay();
  const [list, setList] = useState(deck.lists[0]);

  return (
    <div className="meta-deck">
      <section className="card stack">
        <DeckArt deck={deck} />
        <div>
          <h1>{deck.name}</h1>
          <Colors colors={deck.colors} />
          <p>{list.player} · {list.event} · {t('place')}: {list.place}</p>
          <p className="muted small">{day(list.date)}{list === deck.lists[0] && ` · ${t('latest')}`}</p>
        </div>
        <CardLists list={list} />
        <a href={`https://mtgtop8.com/event?e=${list.eventId}&d=${list.id}`} target="_blank" rel="noreferrer">{t('viewSource')}</a>
        {deck.artist && <p className="muted small">{t('artBy', { artist: deck.artist })} {t('artCredit')}</p>}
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
