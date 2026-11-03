#!/usr/bin/env node
// Builds data/gk_questions/set-XX.json from draft question files (JSON arrays of draft questions).
// Usage: node scripts/build-gk-sets.mjs <draft.json> [more drafts ...]
//
// A draft question has no option letters yet:
//   { set, topic, subtopic, difficulty, concept, page?, question, answer, distractors: [{ text, mistake }] x3, explanation }
// `page` is the Lucent book page (sourceRef LUCENT_GK_2024#p<page>); Bihar GK and Maths drafts have no page and get
// EXPERT#Bihar / EXPERT#Maths. For every set found in the drafts this script orders the 25 questions so that no topic
// comes twice in a row, places the correct answer on a spread of letters (7/6/6/6 across A-D), and writes the set file.
// Ordering and letters are seeded by the set number, so rebuilding gives the same file.
// Run `npm run validate:gk` afterwards.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "data", "gk_questions");
const LETTERS = ["A", "B", "C", "D"];
const EXPERT = { "बिहार सामान्य ज्ञान": "EXPERT#Bihar", "प्रारंभिक गणित": "EXPERT#Maths" };
const pad = (n) => String(n).padStart(2, "0");

/** Small deterministic PRNG (mulberry32). */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(arr, rand) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Picks the topic with the most questions left (ties broken randomly) that differs from the previous one. */
function order(questions, rand) {
  const byTopic = new Map();
  for (const q of shuffle(questions, rand)) byTopic.set(q.topic, [...(byTopic.get(q.topic) ?? []), q]);
  const out = [];
  let prev = null;
  while (out.length < questions.length) {
    const left = [...byTopic.entries()].filter(([t, qs]) => qs.length && t !== prev);
    if (!left.length) throw new Error(`cannot avoid two "${prev}" questions in a row`);
    const max = Math.max(...left.map(([, qs]) => qs.length));
    const best = left.filter(([, qs]) => qs.length === max);
    const [topic, qs] = best[Math.floor(rand() * best.length)];
    out.push(qs.shift());
    prev = topic;
  }
  return out;
}

function build(setId, drafts) {
  const rand = rng(setId * 7919);
  const ordered = order(drafts, rand);
  const extra = LETTERS[(setId - 1) % 4]; // which letter is correct 7 times instead of 6
  const letters = shuffle([...LETTERS.flatMap((l) => Array(l === extra ? 7 : 6).fill(l))], rand);
  const questions = ordered.map((d, i) => {
    if (d.distractors?.length !== 3) throw new Error(`set ${setId}: "${d.question}" needs exactly 3 distractors`);
    const correct = letters[i];
    const wrong = shuffle(d.distractors, rand);
    const options = {};
    const mistakes = {};
    for (const l of LETTERS) {
      if (l === correct) options[l] = d.answer;
      else {
        const w = wrong.shift();
        options[l] = w.text;
        mistakes[l] = w.mistake;
      }
    }
    options.E = "Not Attempted";
    const sourceRef = EXPERT[d.topic] ?? `LUCENT_GK_2024#p${d.page}`;
    return {
      id: `G${pad(setId)}-Q${pad(i + 1)}`,
      type: "single",
      difficulty: d.difficulty,
      topic: d.topic,
      subtopic: d.subtopic,
      concept: d.concept,
      source: "Generated",
      sourceRef,
      question: d.question,
      options,
      correct: [correct],
      explanation: d.explanation,
      distractorMistakeType: mistakes,
    };
  });
  return { setId, title: `GK/GS Set ${setId}`, questions };
}

function main() {
  const files = process.argv.slice(2);
  if (!files.length) {
    console.log("usage: node scripts/build-gk-sets.mjs <draft.json> [more drafts ...]");
    process.exit(1);
  }
  const bySet = new Map();
  for (const f of files) {
    for (const d of JSON.parse(fs.readFileSync(f, "utf8"))) bySet.set(d.set, [...(bySet.get(d.set) ?? []), d]);
  }
  fs.mkdirSync(OUT, { recursive: true });
  for (const [setId, drafts] of [...bySet.entries()].sort((a, b) => a[0] - b[0])) {
    if (drafts.length !== 25) console.log(`! set ${setId}: ${drafts.length} draft questions (expected 25)`);
    const file = path.join(OUT, `set-${pad(setId)}.json`);
    fs.writeFileSync(file, JSON.stringify(build(setId, drafts), null, 2) + "\n");
    console.log(`wrote ${path.relative(ROOT, file)}`);
  }
}

main();
