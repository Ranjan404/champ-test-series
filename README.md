# Champ Test Series

CSE practice-test web app: 60 sets x 25 exam-level questions, one question at a time, instant feedback,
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
| `npm run validate` | Check the practice sets in `data/questions/` |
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
  questions/set-01..60.json
  dailyquestions/set-01..50.json  # Daily Question rotation (ids D01-Q01...)
  pyq_questions/set-01..31.json   # PYQ sets (ids P01-Q01...)
  full_length_questions/set-01..05.json  # Full Length Tests, 150 questions each (ids F01-Q001...)
  tre4_questions/set-01..07.json  # TRE4 Full Length Tests, 150 questions each (ids T01-Q001...)
  gk_questions/set-01..NN.json   # GK/GS sets, Hindi, 25 questions each (ids G01-Q01...)
  progress/<userId>.json  # { unlockedUpTo, sets: { "<n>": current attempt }, history: [completed attempts] }
```

- Writes are atomic (temp file + rename) and serialised per file.
- `unlockedUpTo` only ever goes up. Reset deletes the set's current attempt; finished attempts stay in `history`
  (score + wrong question ids), which feeds "score improved from X to Y" and repeated-weakness detection.
- Correct answers, topics and difficulty never reach the browser before you submit. Scoring is server-side only.

## Practice Sets (rules enforced by `npm run validate`)

60 sets of 25 single-answer questions at the level of the real BPSC TRE 3.0 paper: short, direct, mostly easy to medium.
Every set has the same mix, close to the TRE 3.0 topic weights: Data Structures 5; Digital Logic 4; Operating Systems 3;
DBMS, Networks, C/C++/Java and Fundamentals 2 each; Software Engineering, Web, AI/IoT and Theory of Computation 1 each;
and 1 from Python or Cybersecurity. Also 8-13 Easy, 8-14 Medium and 2-6 Hard, no two consecutive questions on the same
topic, answer letters spread across A-D, no "all/none of the above", and no repeated question across the sets. Every
question is tagged `Generated`: they are not previous year questions.

The sets were rebuilt on 2026-12-25 from the 824 best questions of the first 50 sets plus 676 new ones. Set numbers and
question ids are reused, so results made on the old questions are moved to `practiceArchive` in the user's progress the
next time it is loaded (`upgradeProgress` in `lib/store.ts`); unlocked sets stay unlocked. Raise `PRACTICE_VERSION` in
`lib/types.ts` whenever the questions are replaced.

## Daily Question

One daily set per day (Indian time), rotating through `data/dailyquestions/set-01..50.json`: set 1 on
2026-12-25 (`DAILY_START_DATE` in `lib/daily.ts`), set 2 the next day, and back to set 1 after the last file. Adding
`set-51.json` adds it to the rotation. Each set has 25 single-answer questions, a 25-minute timer and the same
+1 / -1/3 / 0 marking, and can be attempted any number of times that day. The test works like the practice sets:
question palette, mark for review, Previous, Save & Next, and Submit (automatic when time runs out).

Attempts are kept on the server (`daily` in the progress file), so a reload or another device resumes the same
attempt. The 25 minutes are timed on the server. Correct answers only reach the browser on the result page.

The 1,250 Computer Science questions are original predictions for BPSC TRE 4.0, based on the topic weights and style of
TRE 1.0 to 3.0 and STET, so they are tagged `Generated`. They replaced the first 40 sets on 2026-12-25. Every set has
the same mix (enforced by `npm run validate:daily`): Data Structures 4; Digital Logic, Operating Systems, DBMS and
Networks 3 each; C/C++/Java and Fundamentals 2 each; Python, Software Engineering, Web and AI/IoT 1 each; and 1 from
Theory of Computation or Cybersecurity.

When you replace the question files, move `DAILY_START_DATE` to that day. Results of attempts made on the old questions
then stop opening, because set numbers and question ids are reused.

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

## TRE4 Full Length Tests

The TRE4 Full Length Test page (`/tre4`) has 7 predicted papers for BPSC TRE 4.0 (class 11-12 Computer Science), in
`data/tre4_questions/set-01..07.json`. The timer, marking, unlocking and report work as in Full Length Tests; progress is
kept separately in `progress.tre4`. Every paper has the same mix: 9 English + 21 Hindi, 40 GK/GS (6 of them maths), and
80 Computer Science. Each question has four real options plus E = "Not Attempted".

The questions are original predictions based on the topic weights of TRE 1.0 to 3.0 and STET, so they are tagged
`Generated`. They are not previous year questions. `tests/tre4.test.ts` checks the mix and the rules. Adding `set-08.json`
adds a test.

All test pages are grouped under the **Test** menu in the navbar.

## GK/GS Sets

The **GK/GS** navbar link opens `/gk`: Hindi General Studies sets for BPSC TRE 4.0, 25 single-answer questions each, in
`data/gk_questions/set-01..NN.json` (ids `G01-Q01`...). They work like PYQ sets: 25-minute timer, +1 / -1/3 / 0 marking,
sequential unlocking, retake and the result report. Progress is kept separately in `progress.gk`. Adding a set file adds a set.

The GS part of TRE 1.0, 2.0 and 3.0 was 40 questions in five blocks of 8: maths, science, current affairs and awareness,
geography, modern Indian history. The sets were rebuilt on 2026-12-25 in that pattern without the maths block (enforced by
`npm run validate:gk`):

| Topic | Per set |
| --- | --- |
| सामान्य विज्ञान | 6 |
| समसामयिकी एवं सामान्य जागरूकता (4-7 of them dated current affairs) | 7 |
| भूगोल एवं पर्यावरण | 6 |
| आधुनिक भारत का इतिहास (mostly the freedom movement) | 6 |

Each set also has 3-6 Bihar questions inside these topics (subtopic `बिहार: ...`), 8-14 Easy, 8-14 Medium and 1-5 Hard, no
topic twice in a row, each answer letter correct 4-8 times, no "all/none of the above" option, Hindi text, and no repeated
question or concept across sets. Questions are tagged `Generated`, not `PYQ`.

`sourceRef` is `LUCENT_GK_2024#p<page>` (printed page of Lucent's Samanya Gyan 2024, Hindi medium), `EXPERT#<area>`, or for
current affairs `WEB#<yyyy-mm of the event> <url>`. Current affairs run to December 2026 and go out of date: replace the
`WEB#` questions before a later exam. Question ids are reused when sets are rebuilt, so raise `GK_VERSION` in `lib/types.ts`
then; old results move to `gkArchive` in the user's progress and unlocked sets stay unlocked.

Sets are built from draft files with `node scripts/build-gk-sets.mjs <draft.json ...>`, which orders the questions and
places the answer letters, then checked with `npm run validate:gk`.

The old GK/GS pages (OpenTDB quiz, Wikipedia notes and PIB current affairs, `/gk/india`, `/gk/bihar`,
`/gk/current-affairs`) were removed. `SOURCE_USER_AGENT`, `GEMINI_API_KEY`, `GEMINI_MODEL` and `GEMINI_FALLBACK_MODEL`
are no longer used and can be deleted from your environment. `/dashboard/bpsc-tre4` still redirects to `/gk`.
