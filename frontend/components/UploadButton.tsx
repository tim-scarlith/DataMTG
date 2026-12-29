'use client';

import { useState, type ChangeEvent } from 'react';
import { isTextKey, useI18n, type TextKey } from '@/lib/i18n';
import { parseReplay, ReplayError } from '@/lib/replay';
import { useSession } from '@/lib/session';

interface Report {
  file: string;
  status: TextKey;
}

export default function UploadButton() {
  const { t } = useI18n();
  const { matches, decks, add } = useSession();
  const [deckId, setDeckId] = useState('');
  const [busy, setBusy] = useState(false);
  const [reports, setReports] = useState<Report[]>([]);

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    const known = new Set(matches.map((match) => match.id));
    const results: Report[] = [];
    setBusy(true);
    for (const file of input.files ?? []) {
      let status: TextKey = 'uploaded';
      try {
        const match = await parseReplay(file);
        if (known.has(match.id)) status = 'duplicate';
        else {
          await add('matches', { ...match, deckId: deckId || null });
          known.add(match.id);
        }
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
          {t(busy ? 'uploading' : 'upload')}
          <input type="file" accept=".esreplay" multiple disabled={busy} onChange={upload} />
        </label>
        {decks.length > 0 && (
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
