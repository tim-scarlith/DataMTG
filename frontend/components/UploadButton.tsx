'use client';

import { useState, type ChangeEvent } from 'react';
import { isTextKey, useI18n, type TextKey } from '@/lib/i18n';
import { parseReplay, ReplayError } from '@/lib/replay';
import { versionAt } from '@/lib/decks';
import { useSession } from '@/lib/session';
import type { Deck } from '@/lib/types';

interface Report {
  file: string;
  status: TextKey;
}

// With a deck, matches are linked to it
export default function UploadButton({ deck }: { deck?: Deck }) {
  const { t } = useI18n();
  const { matches, addMatch, updateMatch, isTooOldFor } = useSession();
  const [busy, setBusy] = useState(false);
  const [reports, setReports] = useState<Report[]>([]);
  const [removed, setRemoved] = useState(0);

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    const known = new Map(matches.map((match) => [match.id, match.deckId]));
    const results: Report[] = [];
    let trimmed = 0;
    setBusy(true);
    for (const file of input.files ?? []) {
      let status: TextKey = 'uploaded';
      try {
        const match = await parseReplay(file);
        const link = deck
          ? { deckId: deck.id, deckVersion: versionAt(deck, match.playedAt).number }
          : { deckId: null, deckVersion: null };
        const isNew = !known.has(match.id);
        if (!isNew && (!deck || known.get(match.id) === deck.id)) status = 'duplicate';
        else if (deck && isTooOldFor(deck.id, match.playedAt)) status = 'tooOld';
        else {
          trimmed += isNew ? await addMatch({ ...match, ...link }) : await updateMatch(match.id, link);
          if (!isNew) status = 'assigned';
          known.set(match.id, link.deckId);
        }
      } catch (error) {
        const code = error instanceof ReplayError ? error.message : '';
        status = isTextKey(code) ? code : 'errorGeneric';
      }
      results.push({ file: file.name, status });
    }
    input.value = ''; // Allows picking the same file again
    setReports(results);
    setRemoved(trimmed);
    setBusy(false);
  }

  return (
    <section className="upload">
      <div className="row">
        <label className="button primary file">
          {busy ? t('uploading') : deck ? t('uploadTo', { deck: deck.name }) : t('upload')}
          <input type="file" accept=".esreplay" multiple disabled={busy} onChange={upload} />
        </label>
      </div>
      {removed > 0 && <p className="notice small" role="status">{t('oldRemoved', { count: removed })}</p>}
      <ul className="reports" aria-live="polite">
        {reports.map((report, i) => (
          <li key={i}><b>{report.file}</b>: {t(report.status)}</li>
        ))}
      </ul>
    </section>
  );
}
