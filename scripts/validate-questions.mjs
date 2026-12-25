#!/usr/bin/env node
// Validates data/questions/set-XX.json (the 60 exam-level practice sets; rules in the README).
// Usage: node scripts/validate-questions.mjs [setNumber ...]
// With no arguments every set file present is checked, plus cross-set duplicates.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const QDIR = path.join(ROOT, "data", "questions");

// Questions per set, close to the topic weights of TRE 3.0. The last slot alternates between the two ALTERNATING topics.
const MIX = {
  "Data Structures & Algorithms": 5,
  "Digital Logic & Number Systems": 4,
  "Operating Systems": 3,
  "DBMS & SQL": 2,
  "Computer Networks": 2,
  "C, C++, Java & OOP": 2,
  "Computer Fundamentals & Architecture": 2,
  "Software Engineering": 1,
  "Web, Multimedia & E-commerce": 1,
  "AI, IoT & Emerging Tech": 1,
  "Theory of Computation": 1,
};
const ALTERNATING = ["Python Programming", "Cybersecurity & Cryptography"];
export const TOPICS = [...Object.keys(MIX), ...ALTERNATING];
export const MISTAKE_TYPES = [
  "Conceptual",
  "Calculation",
  "Confusion Between Concepts",
  "Careless Error",
  "Question Misread",
  "Memory/Fact",
];
// Allowed number of questions per difficulty in a set.
const DIFF_RANGE = { Easy: [8, 13], Medium: [8, 14], Hard: [2, 6] };
const BANNED = /\b(all|none) of (the above|these|them)\b|\bboth (of )?(the above|these|[a-d]\b)|\bboth [a-d] and [a-d]\b|\bneither\b.*\bnor\b.*\babove\b/i;
const LETTERS = ["A", "B", "C", "D"];

const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

function validateSet(file) {
  const errors = [];
  const warn = [];
  let data;
  try {
    data = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (e) {
    return { errors: [`invalid JSON: ${e.message}`], warn, data: null };
  }
  const n = Number(path.basename(file).match(/set-(\d+)\.json/)?.[1]);
  if (data.setId !== n) errors.push(`setId ${data.setId} does not match file number ${n}`);
  if (data.title !== `Set ${n}`) errors.push(`title should be "Set ${n}"`);
  const qs = data.questions;
  if (!Array.isArray(qs)) return { errors: [...errors, "questions is not an array"], warn, data };
  if (qs.length !== 25) errors.push(`expected 25 questions, got ${qs.length}`);

  const topicCount = {};
  const diffCount = { Easy: 0, Medium: 0, Hard: 0 };
  const letterCount = { A: 0, B: 0, C: 0, D: 0 };
  const concepts = new Set();

  qs.forEach((q, i) => {
    const tag = `Q${i + 1}`;
    const pad = (x) => String(x).padStart(2, "0");
    if (q.id !== `S${pad(n)}-Q${pad(i + 1)}`) errors.push(`${tag}: id should be S${pad(n)}-Q${pad(i + 1)}, got ${q.id}`);
    if (q.type !== "single") errors.push(`${tag}: practice questions are single-answer only`);
    if (!(q.difficulty in DIFF_RANGE)) errors.push(`${tag}: bad difficulty ${q.difficulty}`);
    else diffCount[q.difficulty]++;
    if (!TOPICS.includes(q.topic)) errors.push(`${tag}: unknown topic "${q.topic}"`);
    topicCount[q.topic] = (topicCount[q.topic] || 0) + 1;
    for (const f of ["subtopic", "concept", "question", "explanation", "sourceRef"]) {
      if (typeof q[f] !== "string" || q[f].trim().length < 3) errors.push(`${tag}: missing ${f}`);
    }
    if (q.source !== "Generated") errors.push(`${tag}: source must be "Generated"`);
    if (/\bsyllabus\b/i.test(q.question)) errors.push(`${tag}: the question mentions the syllabus`);

    const c = norm(q.concept);
    if (concepts.has(c)) errors.push(`${tag}: concept repeated within set: ${q.concept}`);
    concepts.add(c);

    const o = q.options || {};
    const keys = Object.keys(o);
    if (keys.join(",") !== "A,B,C,D,E") errors.push(`${tag}: options must be exactly A,B,C,D,E in order`);
    if (o.E !== "Not Attempted") errors.push(`${tag}: option E must be "Not Attempted"`);
    const optTexts = LETTERS.map((l) => String(o[l] ?? "").toLowerCase().replace(/\s+/g, " ").trim());
    if (optTexts.some((t) => !t)) errors.push(`${tag}: empty option`);
    if (new Set(optTexts).size !== 4) errors.push(`${tag}: duplicate option text`);
    for (const l of LETTERS) if (BANNED.test(o[l] ?? "")) errors.push(`${tag}: banned phrasing in option ${l}: "${o[l]}"`);

    const cor = q.correct;
    if (!Array.isArray(cor) || cor.some((x) => !LETTERS.includes(x))) errors.push(`${tag}: correct must be letters from A-D`);
    else {
      if ([...cor].sort().join() !== cor.join() || new Set(cor).size !== cor.length) errors.push(`${tag}: correct must be sorted & unique`);
      if (cor.length !== 1) errors.push(`${tag}: must have exactly 1 correct answer`);
      else letterCount[cor[0]]++;
      const wrong = LETTERS.filter((l) => !cor.includes(l));
      const dm = q.distractorMistakeType || {};
      const dk = Object.keys(dm).sort().join();
      if (dk !== wrong.join()) errors.push(`${tag}: distractorMistakeType keys must be exactly the wrong options [${wrong}], got [${dk}]`);
      for (const [k, v] of Object.entries(dm)) if (!MISTAKE_TYPES.includes(v)) errors.push(`${tag}: bad mistake type "${v}" for ${k}`);
    }
    if (i > 0 && qs[i - 1].topic === q.topic) errors.push(`${tag}: same topic as previous question (${q.topic})`);
  });

  for (const [t, want] of Object.entries(MIX)) if ((topicCount[t] ?? 0) !== want) errors.push(`${topicCount[t] ?? 0} questions on ${t} (want ${want})`);
  const alt = ALTERNATING.reduce((sum, t) => sum + (topicCount[t] ?? 0), 0);
  if (alt !== 1) errors.push(`${alt} questions on ${ALTERNATING.join(" / ")} (want 1)`);
  for (const [d, [min, max]] of Object.entries(DIFF_RANGE)) if (diffCount[d] < min || diffCount[d] > max) errors.push(`difficulty ${d}: ${diffCount[d]} (want ${min}-${max})`);
  for (const l of LETTERS) if (letterCount[l] < 3 || letterCount[l] > 9) errors.push(`correct letter ${l} used ${letterCount[l]} times (want 3-9)`);
  return { errors, warn, data };
}

function main() {
  const args = process.argv.slice(2).map(Number).filter(Boolean);
  const files = fs
    .readdirSync(QDIR)
    .filter((f) => /^set-\d+\.json$/.test(f))
    .filter((f) => !args.length || args.includes(Number(f.match(/\d+/)[0])))
    .sort();
  let failed = 0;
  const seenQ = new Map();
  const seenC = new Map();
  for (const f of files) {
    const { errors, warn, data } = validateSet(path.join(QDIR, f));
    if (data?.questions) {
      for (const q of data.questions) {
        const k = norm(q.question);
        if (seenQ.has(k)) errors.push(`${q.id}: question text duplicates ${seenQ.get(k)}`);
        else seenQ.set(k, q.id);
        const ck = norm(q.concept);
        if (seenC.has(ck)) warn.push(`${q.id}: concept "${q.concept}" also used in ${seenC.get(ck)} (ok only if a clearly different angle)`);
        else seenC.set(ck, q.id);
      }
    }
    if (errors.length) failed++;
    console.log(`${errors.length ? "FAIL" : "PASS"} ${f}${warn.length ? ` (${warn.length} warnings)` : ""}`);
    errors.forEach((e) => console.log(`   x ${e}`));
    warn.forEach((w) => console.log(`   ! ${w}`));
  }
  if (!files.length) console.log("no set files found");
  console.log(`\n${files.length - failed}/${files.length} sets passed`);
  process.exit(failed ? 1 : 0);
}

main();
