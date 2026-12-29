import type { DeckCard } from './types.ts';

// Reads "4 Card", "4x Card", "SB: 1 Card" and Arena "4 Card (SET) 123"
export function parseDecklist(text: string): { main: DeckCard[]; side: DeckCard[]; errors: string[] } {
  const lines = text.split(/\r?\n/).map((line) => line.trim());
  const hasHeader = lines.some((line) => /^sideboard:?$/i.test(line));
  const main = new Map<string, number>();
  const side = new Map<string, number>();
  const errors: string[] = [];
  let inSide = false;

  for (const line of lines) {
    if (/^sideboard:?$/i.test(line)) inSide = true;
    // Without a header, a blank line starts the sideboard
    else if (!line) inSide ||= !hasHeader && main.size > 0;
    else if (/^(deck|main|maindeck|commander|companion|about|name .*):?$/i.test(line)) continue;
    else {
      const found = line.match(/^(SB:\s*)?(\d+)x?\s+(.+?)(\s+\([A-Za-z0-9]+\).*)?$/i);
      const count = Number(found?.[2]);
      if (!found || count < 1 || count > 250) {
        errors.push(line);
        continue;
      }
      const target = inSide || found[1] ? side : main;
      target.set(found[3], (target.get(found[3]) ?? 0) + count);
    }
  }
  const list = (cards: Map<string, number>) => [...cards].map(([name, count]) => ({ name, count }));
  return { main: list(main), side: list(side), errors };
}
