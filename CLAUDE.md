# Goblin Bomb Data

Public name of the app. The repository is still called DataMTG.

App that imports Endstep (endstep.cc) replays and shows match history and stats.

## Start of session
Read `docs/TASKS.md` first: it holds the status of every task and where we stopped.
Update it when a task starts, changes stage or finishes.

## Rules
- Code, file names, comments and commits in English. Talk to the user in Spanish.
- Comments: short and concise, only where they add something.
- UI supports Spanish and English with a language switch. No hardcoded UI text.
- Backend: Node.js + Express in JavaScript (no TypeScript). Frontend: Next.js + TypeScript.
- Database: Firebase Firestore, accessed only from the backend with `firebase-admin`. No Prisma (it does not support Firestore).
- Never commit, read aloud or print credentials. Firebase key file (git-ignored): `datamtg-d13ce-firebase-adminsdk-fbsvc-86555ddd0c.json`. Load its path from `.env`.
- Write the least code that solves the task. No unrequested features or dependencies.
- The user leads the development order. Do not start tasks they have not asked for.
- Never ask for or store Endstep passwords or cookies.

## References
- Replay format: `docs/REPLAY_FORMAT.md`
