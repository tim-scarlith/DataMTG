// Saves recent mtgtop8.com tournament decks in Firestore (reference/{format})
// Usage: node --env-file=.env scripts/update-reference-decks.js (about 30 minutes the first time; decks already read are kept in .cache)
// --download only fills .cache; --build only saves what .cache has
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { db } from '../src/firebase.js';
import { fetchCards, key } from '../src/legality.js';

// Format name -> mtgtop8 format and "Last 2 Months" period
const FORMATS = { Modern: { code: 'MO', period: 51 } };
const MAX_DAYS = 30; // older lists are ignored
const RECENT_DAYS = 10;
const PER_ARCHETYPE = 16;
const PER_NAME = 8;
const DELAY = 5000; // asked for in its robots.txt

const cache = new URL('../.cache/mtgtop8/', import.meta.url);
mkdirSync(cache, { recursive: true });

let last = 0;
async function get(path, page = 1, attempts = 3) {
  try {
    return await request(path, page);
  } catch (error) {
    if (attempts === 1) throw error;
    console.log('retrying', path, error.message);
    return get(path, page, attempts - 1);
  }
}

async function request(path, page) {
  await new Promise((resolve) => setTimeout(resolve, Math.max(0, last + DELAY - Date.now())));
  last = Date.now();
  const response = await fetch(`https://mtgtop8.com/${path}`, {
    ...(page > 1 && { method: 'POST', body: new URLSearchParams({ current_page: page }) }),
    headers: { 'User-Agent': 'mtg-deck-checker/1.0' },
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return new TextDecoder('latin1').decode(await response.arrayBuffer());
}

const unescape = (text) => text.replace(/&#0*39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').trim();

const deckFile = (id) => new URL(`${id}.txt`, cache);
const listsFile = (format) => new URL(`${format}.json`, cache);

// One table row per list
function readRows(page) {
  return page.split('<tr class=hover_tr>').slice(1).flatMap((row) => {
    const link = row.match(/event\?e=(\d+)&d=(\d+)[^>]*>([^<]+)</);
    const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((match) => unescape(match[1].replace(/<[^>]*>/g, '')));
    const date = cells[6]?.match(/^(\d\d)\/(\d\d)\/(\d\d)$/);
    if (!link || !date) return [];
    return [{
      id: Number(link[2]), eventId: Number(link[1]), name: unescape(link[3]),
      player: cells[2], event: cells[3], place: cells[5], date: `20${date[3]}-${date[2]}-${date[1]}`,
    }];
  });
}

const daysBefore = (date, days) => new Date(Date.parse(date) - days * 86400000).toISOString().slice(0, 10);

// Lists of an archetype since a day, newest first: they come in pages of 20
async function readArchetype(path, since) {
  const rows = new Map();
  for (let page = 1; ; page++) {
    const before = rows.size;
    const found = readRows(await get(path, page));
    for (const row of found) rows.set(row.id, row);
    if (found.length < 20 || rows.size === before || found.at(-1).date < since) {
      return [...rows.values()].filter(({ date }) => date >= since);
    }
  }
}

async function download(format, { code, period }) {
  const updated = new Date().toISOString().slice(0, 10);
  const since = daysBefore(updated, MAX_DAYS);
  const rows = new Map();
  const lists = new Map();
  const home = await get(`format?f=${code}&meta=${period}`);
  const archetypes = [...new Set([...home.matchAll(/archetype\?a=(\d+)/g)].map((match) => match[1]))];
  for (const archetype of archetypes) {
    const perName = {};
    const all = await readArchetype(`archetype?a=${archetype}&meta=${period}&f=${code}`, since);
    for (const row of all) rows.set(row.id, row);
    // The newest list of every deck, and some more of the most recent ones
    const chosen = all
      .filter(({ name }) => (perName[name] = (perName[name] ?? 0) + 1) <= PER_NAME)
      .filter((row, i, list) => i < PER_ARCHETYPE || list.findIndex(({ name }) => name === row.name) === i);
    for (const list of chosen) {
      if (!existsSync(deckFile(list.id))) writeFileSync(deckFile(list.id), await get(`mtgo?d=${list.id}`));
      lists.set(list.id, list);
    }
    console.log(format, archetype, all.length, chosen.length);
  }
  if (!lists.size) throw new Error(`${format}: no lists found, the site may have changed`);
  // Every row counts for the popularity, downloaded or not
  const played = [...rows.values()].map(({ name, date }) => ({ name, date }));
  writeFileSync(listsFile(format), JSON.stringify({ updated, played, lists: [...lists.values()] }));
}

// Curly quotes and dashes of Windows-1252, which Node decodes as control characters
const tidy = (text) => text.replace(/[\x91\x92]/g, "'").replace(/[\x93\x94]/g, '"').replace(/[\x96\x97]/g, '-').replace(/[\x80-\x9f]/g, '');

const words = (text) => new Set(text.toLowerCase().match(/[a-z]{4,}/g));

// Three cards that tell the deck apart, its colors and the art of the first card
function describe(name, lists, all, cards) {
  const info = (card) => cards.get(key(card.split('/')[0]));
  const share = (group, card) => group.filter(({ main }) => main.has(card)).length / group.length;
  const spells = [...new Set(lists.flatMap(({ main }) => [...main.keys()]))]
    .filter((card) => info(card) && !/\bLand\b/.test(info(card).type_line.split('//')[0]));
  const inName = words(name);
  const score = (card) => {
    const own = share(lists, card);
    const copies = lists.reduce((sum, { main }) => sum + (main.get(card) ?? 0), 0) / lists.length;
    const named = [...words(card)].some((word) => inName.has(word));
    return own * Math.log(own / share(all, card)) * Math.min(copies, 4) * (named ? 2 : 1);
  };
  const top = spells.map((card) => [card, score(card)]).sort((x, y) => y[1] - x[1]).slice(0, 3).map(([card]) => card);

  // Phyrexian mana and colors with a couple of cards do not count
  const copiesOf = (color) => [...lists[0].main].reduce((sum, [card, count]) => {
    const cost = spells.includes(card) ? info(card).mana_cost ?? info(card).card_faces?.[0].mana_cost ?? '' : '';
    return sum + (cost.replace(/\{[^}]*\/P\}/g, '').includes(color) ? count : 0);
  }, 0);
  const first = top[0] && info(top[0]);
  const face = first?.image_uris ? first : first?.card_faces?.[0];
  return {
    top,
    colors: [...'WUBRG'].filter((color) => copiesOf(color) >= 3).join(''),
    art: face?.image_uris?.art_crop ?? null,
    artist: face?.artist ?? null,
  };
}

// { cards: names, updated, total, totalRecent, decks: [{ name, played, recent, top, colors, art, artist, lists }] }
// Lists go newest first, with cards as [card index, copies]
async function build(format) {
  const { updated, played, lists } = JSON.parse(readFileSync(listsFile(format), 'utf8'));
  const recent = played.filter(({ date }) => date >= daysBefore(updated, RECENT_DAYS));
  const times = (rows, name) => rows.filter((row) => row.name === name).length;
  lists.sort((x, y) => y.date.localeCompare(x.date) || y.id - x.id);
  const read = (text) => new Map([...text.matchAll(/^(\d+) (.+?)\s*$/gm)].map(([, count, name]) => [name, Number(count)]));
  const decks = new Map();
  for (const list of lists) {
    const [main, side = ''] = readFileSync(deckFile(list.id), 'utf8').split(/^Sideboard\s*$/m);
    Object.assign(list, { main: read(main), side: read(side) });
    decks.set(list.name, [...(decks.get(list.name) ?? []), list]);
  }
  const names = [...new Set(lists.flatMap(({ main, side }) => [...main.keys(), ...side.keys()]))];
  const cards = await fetchCards(names.map((name) => name.split('/')[0]));
  const ids = new Map(names.map((name, id) => [name, id]));
  const zone = (list) => [...list].map(([name, count]) => [ids.get(name), count]);
  const result = [...decks].map(([name, own]) => ({
    name,
    played: times(played, name),
    recent: times(recent, name),
    ...describe(name, own, lists, cards),
    lists: own.map(({ name, main, side, ...list }) => ({ ...list, player: tidy(list.player), event: tidy(list.event), main: zone(main), side: zone(side) })),
  }));
  console.log(format, 'played:', played.length, 'recent:', recent.length, 'lists:', lists.length, 'decks:', decks.size, 'cards:', names.length);
  return { cards: names, updated, total: played.length, totalRecent: recent.length, decks: result };
}

if (process.argv.includes('--download')) {
  for (const [format, options] of Object.entries(FORMATS)) await download(format, options);
  process.exit();
}

for (const [format, options] of Object.entries(FORMATS)) {
  if (!process.argv.includes('--build')) await download(format, options);
  // Saved as text: Firestore does not support nested arrays and limits documents to 1 MB
  const data = JSON.stringify(await build(format));
  await db.collection('reference').doc(format).set({ data, updatedAt: new Date().toISOString() });
  console.log(format, 'saved:', Math.round(data.length / 1024), 'KB');
}
process.exit();
