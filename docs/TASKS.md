# Tasks

Status: `pending` | `in progress` | `done`

## Current state
- Active task: none
- Stopped at: meta decks from mtgtop8 (Modern)
- Next step: user decides whether to add the other formats

## Tasks
| ID | Task | Status | Stage / notes |
|----|------|--------|---------------|
| 1 | Analyze the replay format | done | See `REPLAY_FORMAT.md` |
| 2 | Define project rules and context files | done | `CLAUDE.md`, `docs/` |
| 3 | Replay parser (browser) and stats | done | `frontend/lib/replay.ts`, `stats.ts` |
| 4 | Express API + Firestore (matches, decks) | done | `backend/src/app.js` |
| 5 | Login, sign up, guest mode | done | Guest data stays in `sessionStorage`, never sent |
| 6 | Dashboard: card filters, impact, probability, worst cards | done | |
| 7 | Decklists, match list, upload and delete | done | |
| 8 | Responsive UI, ES/EN switch | done | Checked at 360px and 1280px |
| 12 | Matchup analysis: my cards vs. opponent cards | done | Per pair, plus all together |
| 13 | Dark mode switch | done | Saved in `localStorage`, defaults to the device setting |
| 14 | Rename to Goblin Bomb Data and add logo | done | `frontend/public/logo.png`, `frontend/app/icon.png` |
| 15 | Impact charts as pie charts with a sentence each | done | Percentage comparison removed |
| 16 | Draw odds: one labeled chart per card, no joint odds | done | |
| 17 | Deck profiles: versions, own matches, own stats (accounts only) | done | `/decks?id=...` |
| 18 | Deck legality by format | done | `backend/src/legality.js`, uses Scryfall |
| 19 | Opponent deck identification and best/worst matchups | done | `frontend/lib/archetypes.ts` |
| 20 | Deck list filters, deck uploads only inside the profile, 500 matches per deck | done | Limit in `frontend/lib/decks.ts` |
| 21 | Opponent decks listed under each card I lose to | done | |
| 22 | Delete a deck's matches from a date on | done | In the deck profile; `POST /api/matches/delete` |
| 23 | Opponent decks named like mtgtop8, color fix and generic decks | done | `frontend/lib/reference.ts`, `archetypes.ts`; Modern only |
| 24 | Dashboard of accounts: no uploads, my cards only from the decklist | done | Guests keep the free search |
| 25 | Meta decks that play a faced card | done | `frontend/components/MetaDecks.tsx`, main deck only |
| 26 | Meta page with every tournament list | done | `/meta?deck=...` |
| 27 | Meta page as tiles: art, colors, key cards, popularity, format selector | done | Win rate pending a decision |
| 28 | Tabs in the dashboard and deck profile; one match list with filters | done | `Tabs.tsx`, `MatchPanel.tsx` |
| 29 | Match rows show my deck; its deck is read-only | done | To assign one, upload the file from the deck profile |
| 30 | Daily update of the meta decks with GitHub Actions | in progress | `.github/workflows/update-meta.yml`; needs the `FIREBASE_KEY` secret and a first manual run |
| 9 | Netlify config | done | Function bundle tested locally, never deployed |
| 10 | Connect the real Firebase project | done | Email/password tested end to end; Google tested up to its sign-in window |
| 11 | Deploy to Netlify | done | Deploys from `tim-scarlith/DataMTG` on every push to `main` |

## Commands
- API: `npm run dev --prefix backend` (port 4000)
- Web: `npm run dev --prefix frontend` (port 3000)
- Tests: `npm test --prefix frontend`, `npm run test:emulator --prefix backend` (needs Java)

- Refresh meta decks: `node --env-file=.env scripts/update-reference-decks.js` in `backend`, or run the "Update meta decks" workflow

## Definitions
- Rates are per game, not per match, except "Match win rate".
- Played: cast, played as a land or put onto the battlefield. Faced: seen in any visible zone or on the stack.
- Drawn: was in hand after mulligans, so tutors and long games raise it above the odds.

## Decisions
- 2026-12-29: Data comes from uploaded `.esreplay` files; no public Endstep API was found.
- 2026-12-29: Express backend in JavaScript, Next.js + TypeScript frontend, UI in Spanish and English.
- 2026-12-29: Firestore as database. Prisma discarded: it does not support Firestore. Zod validates the data.
- 2026-12-29: Replays are parsed in the browser; only a summary is stored, never the original file.
- 2026-12-29: Netlify target: static Next.js export + Express as a Netlify Function under `/api`.
- 2027-01-02: Login with email and password or Google.
- 2027-01-02: No `node --watch` in the backend: it restarted by itself and dropped requests. Restart it after backend changes.
- 2026-12-29: Copies per card go from 1 to 4 and default to the decklist count, or 4.
- 2026-12-29: Matchup chart (my cards vs. opponent cards) replaced the "only games vs." checkbox.
- 2027-01-02: Deck size is always 60 when only Modern matches are shown; otherwise the user picks it (default 60).
- 2027-01-02: `firebase-admin` must be bundled by esbuild (no `external_node_modules`): Netlify cannot `require()` its ESM dependencies.
- 2027-01-02: MTGGoldfish rejects automated access (403), so opponent decks are identified with MTGOFormatData rules (MIT). To refresh them: clone it and run `node scripts/update-archetypes.mjs <path>` in `frontend`.
- 2027-01-02: The opponent deck is computed when shown; only the user's correction is stored (`opponentDeck`).
- 2027-01-02: Illegal decks are rejected by the server with the reasons and the formats where they are legal.
- 2027-01-02: A match is linked to the deck version in use on its date; the user can change it.
- 2027-01-02: Uploads are never refused. Each deck stores 500 matches: when it is full, the browser deletes the oldest by play date to make room, never the batch just uploaded. Matches without a deck have no limit.
- 2027-01-02: Tournament decks come from mtgtop8.com (one request every 5 seconds, as its robots.txt asks). mtgdecks.net blocks AI bots: do not use it.
- 2027-01-02: Tournament decks live in Firestore (`reference/{format}`, public read through the API), not in the app bundle. To add a format: `FORMATS` in the script and `META_FORMATS` in `archetypes.ts`.
- 2027-01-02: Opponent deck order: closest tournament deck, then MTGOFormatData rules, then its generic decks. Colors ignore Phyrexian mana and a color seen on a single card.
- 2027-01-02: Meta share counts every mtgtop8 list of the last 30 days, never older; the last 10 days are the default view and weigh more when naming opponents. Only up to 8 lists per name are stored.
- 2027-01-02: No win rates from mtgo.com: its terms seem to forbid scraping. mtgtop8 only publishes final places.
- 2027-01-02: User decks are never changed automatically.
- 2026-12-29: Charts are plain HTML/SVG, no chart library.

## Ideas (not approved)
- Win rate going first/second, by mulligans, game 1 vs. games after sideboarding. The data is already stored.
- Password reset link.
