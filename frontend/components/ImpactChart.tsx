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
  rows: ImpactRow[];
}

const MIN_SAMPLE = 10;

export default function ImpactChart({ title, hint, withLabel, withoutLabel, rows }: Props) {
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
      {!rows.length && <p className="muted">{t('addCardsHint')}</p>}
      {rows.length > 0 && (
        <p className="legend">
          <span><i className="series-1" />{withLabel}</span>
          <span><i className="series-2" />{withoutLabel}</span>
        </p>
      )}
      {rows.map((row) => {
        const a = percent(row.with);
        const b = percent(row.without);
        const diff = a === null || b === null ? null : Math.round(a - b);
        return (
          <div key={row.name} className="impact">
            <div className="row between">
              <b>{row.name}</b>
              <span className="small">
                {diff === null
                  ? t('notComparable')
                  : `${t('difference')}: ${diff > 0 ? '▲ +' : diff < 0 ? '▼ ' : ''}${diff} ${t('points')}`}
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
