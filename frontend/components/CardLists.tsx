'use client';

import { total } from '@/lib/decks';
import { useI18n } from '@/lib/i18n';
import type { MetaList } from '@/lib/reference';
import { cardKey } from '@/lib/stats';

// Main deck and sideboard of a tournament list
export default function CardLists({ list, highlight = '' }: { list: MetaList; highlight?: string }) {
  const { t } = useI18n();
  return (['main', 'side'] as const).map((zone) => list[zone].length > 0 && (
    <div key={zone}>
      <b>{t(zone)} ({total(list[zone])})</b>
      <ul className="card-list">
        {list[zone].map(({ name, count }) => (
          <li key={name}>{cardKey(name) === cardKey(highlight) ? <b>{count} {name}</b> : `${count} ${name}`}</li>
        ))}
      </ul>
    </div>
  ));
}
