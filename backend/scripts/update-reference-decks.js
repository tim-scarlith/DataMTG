// Saves recent mtgtop8.com tournament decks in Firestore (reference/{format})
// Usage: node --env-file=.env scripts/update-reference-decks.js (about 30 minutes the first time; decks already read are kept in .cache)
// --build skips the download and only uses .cache
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { db } from '../src/firebase.js';

// Format name -> mtgtop8 format and "Last 2 Months" period
const FORMATS = { Modern: { code: 'MO', period: 51 } };
const PER_ARCHETYPE = 16;
const PER_NAME = 8;
const DELAY = 5000; // asked for in its robots.txt

const cache = new URL('../.cache/mtgtop8/', import.meta.url);
mkdirSync(cache, { recursive: true });

let last = 0;
async function get(path) {
  await new Promise((resolve) => setTimeout(resolve, Math.max(0, last + DELAY - Date.now())));
  const response = await fetch(`https://mtgtop8.com/${path}`, {
    headers: { 'User-Agent': 'mtg-deck-checker/1.0' },
    signal: AbortSignal.timeout(30000),
  });
  last = Date.now();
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

async function download(format, { code, period }) {
  const lists = new Map();
  const home = await get(`format?f=${code}&meta=${period}`);
  const archetypes = [...new Set([...home.matchAll(/archetype\?a=(\d+)/g)].map((match) => match[1]))];
  for (const archetype of archetypes) {
    const perName = {};
    const chosen = readRows(await get(`archetype?a=${archetype}&meta=${period}&f=${code}`))
      .filter(({ name }) => (perName[name] = (perName[name] ?? 0) + 1) <= PER_NAME)
      .slice(0, PER_ARCHETYPE);
    for (const list of chosen) {
      if (!existsSync(deckFile(list.id))) writeFileSync(deckFile(list.id), await get(`mtgo?d=${list.id}`));
      lists.set(list.id, list);
    }
    console.log(format, archetype, chosen.length);
  }
  if (!lists.size) throw new Error(`${format}: no lists found, the site may have changed`);
  writeFileSync(listsFile(format), JSON.stringify([...lists.values()]));
}

// { cards: names, decks: [{ name, lists: newest first, with cards as [card index, copies] }] }
function build(format) {
  const cards = [];
  const ids = new Map();
  const read = (text) => [...text.matchAll(/^(\d+) (.+?)\s*$/gm)].map(([, count, name]) => {
    if (!ids.has(name)) ids.set(name, cards.push(name) - 1);
    return [ids.get(name), Number(count)];
  });
  const decks = new Map();
  const lists = JSON.parse(readFileSync(listsFile(format), 'utf8'));
  for (const { name, ...list } of lists.sort((x, y) => y.date.localeCompare(x.date) || y.id - x.id)) {
    const [main, side = ''] = readFileSync(deckFile(list.id), 'utf8').split(/^Sideboard\s*$/m);
    if (!decks.has(name)) decks.set(name, []);
    decks.get(name).push({ ...list, main: read(main), side: read(side) });
  }
  console.log(format, 'lists:', lists.length, 'decks:', decks.size, 'cards:', cards.length);
  return { cards, decks: [...decks].map(([name, lists]) => ({ name, lists })).sort((x, y) => x.name.localeCompare(y.name)) };
}

for (const [format, options] of Object.entries(FORMATS)) {
  if (!process.argv.includes('--build')) await download(format, options);
  // Saved as text: Firestore does not support nested arrays and limits documents to 1 MB
  const data = JSON.stringify(build(format));
  await db.collection('reference').doc(format).set({ data, updatedAt: new Date().toISOString() });
  console.log(format, 'saved:', Math.round(data.length / 1024), 'KB');
}
process.exit();
