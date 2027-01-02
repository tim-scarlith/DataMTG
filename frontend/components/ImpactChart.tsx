'use client';

import { useI18n } from '@/lib/i18n';
import { percent, type Rate } from '@/lib/stats';

export interface ImpactSide {
  label: string;
  rate: Rate;
  text: string;
}

export interface ImpactRow {
  name: string;
  sides: ImpactSide[];
}

interface Props {
  title: string;
  hint: string;
  emptyText?: string;
  rows: ImpactRow[];
}

const MIN_SAMPLE = 10;

export default function ImpactChart({ title, hint, emptyText, rows }: Props) {
  const { t } = useI18n();
  const small = rows.some((row) => row.sides.some((side) => side.rate.games < MIN_SAMPLE));

  return (
    <section className="card stack">
      <div>
        <h2>{title}</h2>
        <p className="muted">{hint}</p>
      </div>
      {!rows.length && <p className="muted">{emptyText ?? t('addCardsHint')}</p>}
      {rows.length > 0 && (
        <p className="legend">
          <span><i className="series-1" />{t('gamesWon')}</span>
          <span><i className="series-2" />{t('gamesNotWon')}</span>
        </p>
      )}
      {rows.map((row) => (
        <div key={row.name} className="impact">
          <h3>{row.name}</h3>
          <div className="pies">
            {row.sides.map(({ label, rate, text }) => {
              const value = percent(rate);
              const slices = `conic-gradient(var(--series-1) ${value}%, var(--series-2) 0)`;
              return (
                <div key={label} className="pie-item">
                  <div className="pie" style={value === null ? undefined : { background: slices }} aria-hidden />
                  <div>
                    <b>{label}{value !== null && `: ${Math.round(value)}%`}</b>
                    <p className="small">{text}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
      {small && <p className="notice small">{t('smallSample')}</p>}
    </section>
  );
}
