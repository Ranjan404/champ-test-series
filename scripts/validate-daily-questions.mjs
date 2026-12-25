#!/usr/bin/env node
// Validates data/dailyquestions/set-XX.json (the Daily Question rotation).
// Usage: node scripts/validate-daily-questions.mjs [setNumber ...]
// Every set has the TRE 4 style topic mix below; difficulty is not fixed.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIR = path.join(ROOT, "data", "dailyquestions");

export const DAILY_TOPICS = [
  "Computer Fundamentals & Architecture",
  "Digital Logic & Number Systems",
  "C, C++, Java & OOP",
  "Python Programming",
  "Data Structures & Algorithms",
  "DBMS & SQL",
  "Computer Networks",
  "Cybersecurity & Cryptography",
  "Operating Systems",
  "Theory of Computation",
  "AI, IoT & Emerging Tech",
  "Web, Multimedia & E-commerce",
  "Software Engineering",
  "Office Tools & Internet",
];
// Questions per set, weighted towards what TRE 3.0 asked most. The last slot alternates between the two ALTERNATING topics.
const MIX = {
  "Data Structures & Algorithms": 4,
  "Digital Logic & Number Systems": 3,
  "Operating Systems": 3,
  "DBMS & SQL": 3,
  "Computer Networks": 3,
  "C, C++, Java & OOP": 2,
  "Computer Fundamentals & Architecture": 2,
  "Python Programming": 1,
  "Software Engineering": 1,
  "Web, Multimedia & E-commerce": 1,
  "AI, IoT & Emerging Tech": 1,
};
const ALTERNATING = ["Theory of Computation", "Cybersecurity & Cryptography"];
const MISTAKE_TYPES = ["Conceptual", "Calculation", "Confusion Between Concepts", "Careless Error", "Question Misread", "Memory/Fact"];
const BANNED = /\b(all|none) of (the above|these|them)\b|\bboth (of )?(the above|these|[a-d]\b)|\bmore than one of\b/i;
const LETTERS = ["A", "B", "C", "D"];
const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

function validateSet(file) {
  const errors = [];
  let data;
  try {
    data = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (e) {
    return { errors: [`invalid JSON: ${e.message}`], data: null };
  }
  const n = Number(path.basename(file).match(/set-(\d+)\.json/)?.[1]);
  const pad = (x) => String(x).padStart(2, "0");
  if (data.setId !== n) errors.push(`setId ${data.setId} does not match file number ${n}`);
  if (data.title !== `Daily Set ${n}`) errors.push(`title should be "Daily Set ${n}"`);
  const qs = data.questions;
  if (!Array.isArray(qs)) return { errors: [...errors, "questions is not an array"], data };
  if (qs.length !== 25) errors.push(`expected 25 questions, got ${qs.length}`);
  const letterCount = { A: 0, B: 0, C: 0, D: 0 };
  qs.forEach((q, i) => {
    const tag = `Q${i + 1}`;
    if (q.id !== `D${pad(n)}-Q${pad(i + 1)}`) errors.push(`${tag}: id should be D${pad(n)}-Q${pad(i + 1)}, got ${q.id}`);
    if (q.type !== "single") errors.push(`${tag}: daily questions are single-answer only`);
    if (!["Easy", "Medium", "Hard"].includes(q.difficulty)) errors.push(`${tag}: bad difficulty ${q.difficulty}`);
    if (!DAILY_TOPICS.includes(q.topic)) errors.push(`${tag}: unknown topic "${q.topic}"`);
    for (const f of ["subtopic", "concept", "question", "explanation", "sourceRef"]) {
      if (typeof q[f] !== "string" || q[f].trim().length < 3) errors.push(`${tag}: missing ${f}`);
    }
    if (q.source !== "Generated" && q.source !== "PYQ") errors.push(`${tag}: bad source`);
    const o = q.options || {};
    if (Object.keys(o).join(",") !== "A,B,C,D,E") errors.push(`${tag}: options must be exactly A,B,C,D,E in order`);
    if (o.E !== "Not Attempted") errors.push(`${tag}: option E must be "Not Attempted"`);
    const texts = LETTERS.map((l) => String(o[l] ?? "").toLowerCase().replace(/\s+/g, " ").trim());
    if (texts.some((t) => !t)) errors.push(`${tag}: empty option`);
    if (new Set(texts).size !== 4) errors.push(`${tag}: duplicate option text`);
    for (const l of LETTERS) if (BANNED.test(o[l] ?? "")) errors.push(`${tag}: banned phrasing in option ${l}: "${o[l]}"`);
    const cor = q.correct;
    if (!Array.isArray(cor) || cor.length !== 1 || !LETTERS.includes(cor[0])) errors.push(`${tag}: correct must be exactly one of A-D`);
    else {
      letterCount[cor[0]]++;
      const wrong = LETTERS.filter((l) => l !== cor[0]);
      const dm = q.distractorMistakeType || {};
      if (Object.keys(dm).sort().join() !== wrong.join()) errors.push(`${tag}: distractorMistakeType keys must be exactly [${wrong}]`);
      for (const [k, v] of Object.entries(dm)) if (!MISTAKE_TYPES.includes(v)) errors.push(`${tag}: bad mistake type "${v}" for ${k}`);
    }
    if (i > 0 && qs[i - 1].topic === q.topic) errors.push(`${tag}: same topic as previous question (${q.topic})`);
    if (JSON.stringify(q).includes("\u2014")) errors.push(`${tag}: contains an em dash`);
  });
  const inTopic = (t) => qs.filter((q) => q.topic === t).length;
  for (const [t, want] of Object.entries(MIX)) if (inTopic(t) !== want) errors.push(`${inTopic(t)} questions on ${t} (want ${want})`);
  const alt = ALTERNATING.reduce((n, t) => n + inTopic(t), 0);
  if (alt !== 1) errors.push(`${alt} questions on ${ALTERNATING.join(" / ")} (want 1)`);
  for (const l of LETTERS) if (letterCount[l] < 3 || letterCount[l] > 9) errors.push(`correct letter ${l} used ${letterCount[l]} times (want 3-9)`);
  return { errors, data };
}

function main() {
  const args = process.argv.slice(2).map(Number).filter(Boolean);
  const files = fs
    .readdirSync(DIR)
    .filter((f) => /^set-\d+\.json$/.test(f))
    .filter((f) => !args.length || args.includes(Number(f.match(/\d+/)[0])))
    .sort();
  let failed = 0;
  const seen = new Map();
  files.forEach((f, i) => {
    if (!args.length && f !== `set-${String(i + 1).padStart(2, "0")}.json`) console.log(`! ${f}: set numbers must be consecutive from 01`);
    const { errors, data } = validateSet(path.join(DIR, f));
    for (const q of data?.questions ?? []) {
      const key = norm(q.question) + "|" + Object.values(q.options ?? {}).map(norm).sort().join("|");
      if (seen.has(key)) errors.push(`${q.id}: duplicates ${seen.get(key)}`);
      else seen.set(key, q.id);
    }
    if (errors.length) failed++;
    console.log(`${errors.length ? "FAIL" : "PASS"} ${f}`);
    errors.forEach((e) => console.log(`   x ${e}`));
  });
  if (!files.length) console.log("no daily set files found");
  console.log(`\n${files.length - failed}/${files.length} daily sets passed`);
  process.exit(failed ? 1 : 0);
}

main();
