'use client';

import { useI18n } from '@/lib/i18n';
import { percent, type Rate } from '@/lib/stats';

export interface ImpactRow {
  name: string;
  with: Rate;
  without: Rate;
}

interface Props {
  title: string;
  hint: string;
  withLabel: string;
  withoutLabel: string;
  moreText: string;
  lessText: string;
  emptyText?: string;
  rows: ImpactRow[];
}

const MIN_SAMPLE = 10;

export default function ImpactChart({ title, hint, withLabel, withoutLabel, moreText, lessText, emptyText, rows }: Props) {
  const { t } = useI18n();
  const small = rows.some((row) => Math.min(row.with.games, row.without.games) < MIN_SAMPLE);

  function bar(label: string, rate: Rate, series: string) {
    const value = percent(rate);
    const detail = `${label}: ${rate.wins}/${rate.games} ${t('games')}`;
    return (
      <div className="bar-line" title={detail}>
        <div className="track">
          <div className={`fill ${series}`} style={{ width: `${value ?? 0}%` }} />
        </div>
        <span className="value">{value === null ? '—' : `${Math.round(value)}%`}</span>
        <span className="muted small count">{rate.wins}/{rate.games}</span>
      </div>
    );
  }

  return (
    <section className="card stack">
      <div>
        <h2>{title}</h2>
        <p className="muted">{hint}</p>
      </div>
      {!rows.length && <p className="muted">{emptyText ?? t('addCardsHint')}</p>}
      {rows.length > 0 && (
        <p className="legend">
          <span><i className="series-1" />{withLabel}</span>
          <span><i className="series-2" />{withoutLabel}</span>
        </p>
      )}
      {rows.map((row) => {
        const a = percent(row.with);
        const b = percent(row.without);
        let verdict = t('notComparable');
        if (a !== null && b !== null) {
          const text = a > b ? `▲ ${moreText}` : a < b ? `▼ ${lessText}` : t('sameRate');
          verdict = `${text}: ${Math.round(a)}% vs ${Math.round(b)}%`;
        }
        return (
          <div key={row.name} className="impact">
            <div className="impact-head">
              <b>{row.name}</b>
              <span className="small">
                {verdict}
              </span>
            </div>
            {bar(withLabel, row.with, 'series-1')}
            {bar(withoutLabel, row.without, 'series-2')}
          </div>
        );
      })}
      {small && <p className="notice small">{t('smallSample')}</p>}
    </section>
  );
}
