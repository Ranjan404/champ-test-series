# Champ Test Series

CSE practice-test web app: 50 sets x 25 syllabus-based questions, one question at a time, instant feedback,
+1 / -1/3 / 0 marking, sequential unlocking and a detailed result report per set.

Built with Next.js 16 (App Router) + TypeScript + Tailwind CSS v4. All data lives in JSON files; there is no database.

## Quick start

```bash
npm install
cp .env.example .env.local        # then put a long random SESSION_SECRET in it
npm run create-user -- yourname   # prompts for a password (min 8 chars)
npm run dev                       # http://localhost:3000
```

Production:

```bash
npm run build
npm start                         # port 3000; set PORT to change
```

Session cookies are `Secure` in production, so serve it over HTTPS. If you run `npm start` over plain
http (e.g. on a LAN), set `INSECURE_COOKIES=1`, or login won't stick.

## Hosting

The app writes progress to `data/progress/*.json`, so it needs a server with a persistent disk (a VPS,
Railway/Render with a disk, or your own machine). Vercel serverless won't work (read-only filesystem).
Run a single Node process: the file locks are in-process.

With Supabase configured (`SUPABASE_URL` + `SUPABASE_SECRET_KEY` in `.env.local`), users and progress are stored in
Supabase instead, so serverless hosts like Vercel work too. Setup: run `supabase/schema.sql` in the Supabase SQL
Editor, then `npm run migrate-to-supabase` to copy existing `data/users.json` and `data/progress/*.json`.
Questions always stay in `data/questions/`. Setting `DATA_DIR` forces the JSON files (the e2e tests do this).

## Scripts

| Command | What it does |
| --- | --- |
| `npm run create-user -- <name> [password]` | Add a user, or reset an existing user's password |
| `npm run validate` | Check every question set against `syllabus/TEST_RULES.md` |
| `npm run validate:daily` | Check the Daily Question sets in `data/dailyquestions/` |
| `npm run validate:pyq` | Check the PYQ sets in `data/pyq_questions/` |
| `npm run validate:gk` | Check the GK/GS sets in `data/gk_questions/` |
| `npm test` | Unit tests: scoring, unlock, reset, report |
| `npm run test:e2e` | Build + Playwright run on phone and desktop sizes |
| `npm run lint` | TypeScript type check |

## Data

```
data/
  users.json              # [{ id, username, passwordHash, createdAt }]  (bcrypt hashes)
  questions/set-01..50.json
  dailyquestions/set-01..40.json  # Daily Question rotation (ids D01-Q01...)
  pyq_questions/set-01..31.json   # PYQ sets (ids P01-Q01...)
  full_length_questions/set-01..05.json  # Full Length Tests, 150 questions each (ids F01-Q001...)
  gk_questions/set-01..NN.json   # GK/GS sets, Hindi, 25 questions each (ids G01-Q01...)
  progress/<userId>.json  # { unlockedUpTo, sets: { "<n>": current attempt }, history: [completed attempts] }
```

- Writes are atomic (temp file + rename) and serialised per file.
- `unlockedUpTo` only ever goes up. Reset deletes the set's current attempt; finished attempts stay in `history`
  (score + wrong question ids), which feeds "score improved from X to Y" and repeated-weakness detection.
- Correct answers, topics and difficulty never reach the browser before you submit. Scoring is server-side only.

## Question rules (enforced by `npm run validate`)

25 questions, A-D + E = "Not Attempted" (never correct), max 4 per topic and at least 7 topics, no two
consecutive questions on the same topic, 5 Easy / 12 Medium / 8 Hard, at most 1 multiple-select per set,
answer letters spread across A-D, no "all/none of the above", every question cites its syllabus batch file,
and no duplicate question text or concept across the 50 sets.

Every question is tagged `Generated` (the batch files have no exam-year attribution), so result pages say there
are no PYQ questions.

## Daily Question

One daily set per day (Indian time), rotating through `data/dailyquestions/set-01..40.json`: set 1 on
2026-10-13 (`DAILY_START_DATE` in `lib/daily.ts`), set 2 the next day, and back to set 1 after the last file. Adding
`set-41.json` adds it to the rotation. Each set has 25 single-answer questions, a 25-minute timer and the same
+1 / -1/3 / 0 marking, and can be attempted any number of times that day. The test works like the practice sets:
question palette, mark for review, Previous, Save & Next, and Submit (automatic when time runs out).

Attempts are kept on the server (`daily` in the progress file), so a reload or another device resumes the same
attempt. The 25 minutes are timed on the server. Correct answers only reach the browser on the result page.

The 1,000 questions come from two PDFs: the 328-question "Marathon" paper (answer key checked, questions with
"all/none of the above" rewritten to one correct option) and the "STET Computer Selected Topic" notes (questions
written from the slides). `sourceRef` says which PDF each question came from (`MARATHON_328#Q<n>` or `STET_NOTES#p<page>`).

## PYQs

The PYQs page (`/pyq`) has 31 sets of 25 Computer Science questions taken from previous papers (Bihar STET 2019,
2023 and 2025, and BPSC TRE 1.0, 2.0 and 3.0). Non-CS questions from those papers are not included. The sets work like
practice sets: same 25-minute timer, marking, sequential unlocking, retake and result report. Their progress is kept
separately in `progress.pyq`. Every question is tagged `PYQ`, and its `sourceRef` names the paper and question number.
Adding `set-32.json` adds a set. The same question sometimes appears in more than one paper, and `npm run validate:pyq`
lists those repeats.

## Full Length Tests

The Full Length Test page (`/full-length`) has complete papers of 150 questions in three sections (Language, GK & GS,
Computer Science) with a 150-minute timer. They work like practice sets: marking, sequential unlocking, retake and result
report, with section tabs and a grouped question palette. Progress is kept separately in `progress.fullLength`.

Unlike the other tests, the timer pauses. It stops when the candidate presses Pause, leaves the test page, switches tab or
app, closes the tab, or logs out, and continues from where it stopped on return. The open test reports to the server every
20 seconds; if those reports stop (crash, lost network), the server stops counting 60 seconds after the last one. The
server keeps the time used in `timer.usedMs` on the attempt. Adding `set-06.json` adds a test.

All test pages are grouped under the **Test** menu in the navbar.

## GK/GS Sets

The **GK/GS** navbar link opens `/gk`: Hindi General Studies sets for BPSC TRE 4.0, 25 single-answer questions each, in
`data/gk_questions/set-01..NN.json` (ids `G01-Q01`...). They work like PYQ sets: 25-minute timer, +1 / -1/3 / 0 marking,
sequential unlocking, retake and the result report. Progress is kept separately in `progress.gk`. Adding a set file adds a set.

Every set has the same exam-style mix (enforced by `npm run validate:gk`). There are no maths questions:

| Topic | Per set | Source (`sourceRef`) |
| --- | --- | --- |
| इतिहास (प्राचीन 1, मध्यकालीन 1, आधुनिक 3) | 5 | `LUCENT_GK_2024#p<page>` |
| भूगोल एवं पर्यावरण (विश्व 2, भारत 3) | 5 | `LUCENT_GK_2024#p<page>` |
| भारतीय राजव्यवस्था | 3 | `LUCENT_GK_2024#p<page>` |
| भारतीय अर्थव्यवस्था | 1 | `LUCENT_GK_2024#p<page>` |
| सामान्य विज्ञान (भौतिकी 2, रसायन 2, जीव विज्ञान 2) | 6 | `LUCENT_GK_2024#p<page>` |
| विविध (विज्ञान-प्रौद्योगिकी, विविध, खेल) | 2 | `LUCENT_GK_2024#p<page>` |
| बिहार सामान्य ज्ञान | 3 | `EXPERT#Bihar` |

Plus 5 Easy / 12 Medium / 8 Hard, no topic twice in a row, each answer letter correct 4-8 times, no "all/none of the
above" option, Hindi text, no repeated question or concept across sets. `<page>` is the printed page of Lucent's
Samanya Gyan 2024 (Hindi medium); in the scanned copy the offset to the PDF page differs by chapter (History PDF - 3,
Geography/Polity/Economy/Physics PDF - 1, Chemistry onwards about PDF + 0). Questions are tagged `Generated`, not `PYQ`.

To stop sets repeating facts, each Lucent chapter (History split into ancient / medieval / modern, Geography into world /
India) is read in 50 consecutive slices and set *k* uses slice *k*. The Computer chapter is skipped (the CS sections cover
it), and so are facts that were current only in 2024 (office holders, latest records, recent awards, yearly figures).

Sets are built from draft files with `node scripts/build-gk-sets.mjs <draft.json ...>`, which orders the questions and
places the answer letters, then checked with `npm run validate:gk`.

The old GK/GS pages (OpenTDB quiz, Wikipedia notes and PIB current affairs, `/gk/india`, `/gk/bihar`,
`/gk/current-affairs`) were removed. `SOURCE_USER_AGENT`, `GEMINI_API_KEY`, `GEMINI_MODEL` and `GEMINI_FALLBACK_MODEL`
are no longer used and can be deleted from your environment. `/dashboard/bpsc-tre4` still redirects to `/gk`.
