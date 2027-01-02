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

export default function UploadButton({ deck: fixedDeck }: { deck?: Deck }) {
  const { t } = useI18n();
  const { matches, decks, addMatch, updateMatch } = useSession();
  const [deckId, setDeckId] = useState('');
  const [busy, setBusy] = useState(false);
  const [reports, setReports] = useState<Report[]>([]);

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    const deck = fixedDeck ?? decks.find((item) => item.id === deckId);
    const known = new Map(matches.map((match) => [match.id, match.deckId]));
    const results: Report[] = [];
    setBusy(true);
    for (const file of input.files ?? []) {
      let status: TextKey = 'uploaded';
      try {
        const match = await parseReplay(file);
        const link = deck
          ? { deckId: deck.id, deckVersion: versionAt(deck, match.playedAt).number }
          : { deckId: null, deckVersion: null };
        if (!known.has(match.id)) await addMatch({ ...match, ...link });
        else if (fixedDeck && known.get(match.id) !== fixedDeck.id) {
          await updateMatch(match.id, link);
          status = 'assigned';
        } else status = 'duplicate';
        known.set(match.id, link.deckId);
      } catch (error) {
        const code = error instanceof ReplayError ? error.message : '';
        status = isTextKey(code) ? code : 'errorGeneric';
      }
      results.push({ file: file.name, status });
    }
    input.value = ''; // Allows picking the same file again
    setReports(results);
    setBusy(false);
  }

  return (
    <section className="upload">
      <div className="row">
        <label className="button primary file">
          {busy ? t('uploading') : fixedDeck ? t('uploadTo', { deck: fixedDeck.name }) : t('upload')}
          <input type="file" accept=".esreplay" multiple disabled={busy} onChange={upload} />
        </label>
        {!fixedDeck && decks.length > 0 && (
          <label className="inline">
            {t('assignDeck')}
            <select value={deckId} onChange={(event) => setDeckId(event.target.value)}>
              <option value="">{t('noDeck')}</option>
              {decks.map((deck) => <option key={deck.id} value={deck.id}>{deck.name}</option>)}
            </select>
          </label>
        )}
      </div>
      <ul className="reports" aria-live="polite">
        {reports.map((report, i) => (
          <li key={i}><b>{report.file}</b>: {t(report.status)}</li>
        ))}
      </ul>
    </section>
  );
}
