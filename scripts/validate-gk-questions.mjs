#!/usr/bin/env node
// Validates data/gk_questions/set-XX.json (Hindi GK/GS questions for BPSC TRE 4.0, 25 per set).
// Usage: node scripts/validate-gk-questions.mjs [setNumber ...]
// Every set has the topic mix of the real TRE papers in MIX (no maths), 3-5 Bihar questions, and mostly Easy/Medium questions.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIR = path.join(ROOT, "data", "gk_questions");

const BOOK = /^(LUCENT_GK_2024#p\d{1,3}|EXPERT#[A-Z][a-z]+)$/;
const BOOK_OR_WEB = /^(LUCENT_GK_2024#p\d{1,3}|EXPERT#[A-Z][a-z]+|WEB#20\d\d-\d\d https?:\/\/\S+)$/;
/** Topic mix per set: topic -> [questions per set, allowed sourceRef pattern]. */
const MIX = {
  "सामान्य विज्ञान": [6, BOOK],
  "समसामयिकी एवं सामान्य जागरूकता": [7, BOOK_OR_WEB],
  "भूगोल एवं पर्यावरण": [6, BOOK],
  "आधुनिक भारत का इतिहास": [6, BOOK],
};
/** Allowed range per set of: Bihar questions (subtopic "बिहार: ..."), dated current affairs (sourceRef WEB#), each difficulty. */
const BIHAR_RANGE = [3, 6];
const RECENT_RANGE = [4, 7];
const DIFFICULTY = { Easy: [8, 14], Medium: [8, 14], Hard: [1, 5] };
const MISTAKE_TYPES = ["Conceptual", "Calculation", "Confusion Between Concepts", "Careless Error", "Question Misread", "Memory/Fact"];
const LETTERS = ["A", "B", "C", "D"];
const BANNED_OPTIONS = /(उपर्युक्त|उपरोक्त|इनमें से|ऊपर के|all of the above|none of the above|सभी सही|सभी गलत|कोई नहीं)/i;
const DEVANAGARI = /[\u0900-\u097F]/;
// Unicode-aware: Hindi text must not normalise to an empty string.
const norm = (s) => String(s).toLowerCase().normalize("NFC").replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();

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
  if (data.title !== `GK/GS Set ${n}`) errors.push(`title should be "GK/GS Set ${n}"`);
  const qs = data.questions;
  if (!Array.isArray(qs)) return { errors: [...errors, "questions is not an array"], data };
  if (qs.length !== 25) errors.push(`expected 25 questions, got ${qs.length}`);

  const topicCount = {};
  let bihar = 0;
  let recent = 0;
  const diffCount = {};
  const letterCount = {};
  qs.forEach((q, i) => {
    const tag = `Q${i + 1}`;
    if (q.id !== `G${pad(n)}-Q${pad(i + 1)}`) errors.push(`${tag}: id should be G${pad(n)}-Q${pad(i + 1)}, got ${q.id}`);
    if (q.type !== "single") errors.push(`${tag}: GK/GS questions are single-answer only`);
    if (!(q.difficulty in DIFFICULTY)) errors.push(`${tag}: bad difficulty ${q.difficulty}`);
    diffCount[q.difficulty] = (diffCount[q.difficulty] ?? 0) + 1;
    const mix = MIX[q.topic];
    if (!mix) errors.push(`${tag}: unknown topic "${q.topic}"`);
    else {
      topicCount[q.topic] = (topicCount[q.topic] ?? 0) + 1;
      if (!mix[1].test(String(q.sourceRef))) errors.push(`${tag}: sourceRef "${q.sourceRef}" does not fit topic ${q.topic}`);
    }
    if (String(q.subtopic).startsWith("बिहार")) bihar++;
    if (String(q.sourceRef).startsWith("WEB#")) recent++;
    for (const f of ["subtopic", "concept", "question", "explanation", "sourceRef"]) {
      if (typeof q[f] !== "string" || q[f].trim().length < 2) errors.push(`${tag}: missing ${f}`);
    }
    for (const f of ["question", "explanation", "subtopic"]) {
      if (typeof q[f] === "string" && !DEVANAGARI.test(q[f])) errors.push(`${tag}: ${f} must be in Hindi`);
    }
    if (q.source !== "Generated") errors.push(`${tag}: source must be "Generated"`);
    const o = q.options || {};
    if (Object.keys(o).join(",") !== "A,B,C,D,E") errors.push(`${tag}: options must be exactly A,B,C,D,E in order`);
    if (o.E !== "Not Attempted") errors.push(`${tag}: option E must be "Not Attempted"`);
    // Options compare with whitespace normalised only: "न्यूटन-सेकण्ड" and "न्यूटन/सेकण्ड" are different answers.
    const texts = LETTERS.map((l) => String(o[l] ?? "").normalize("NFC").replace(/\s+/g, " ").trim().toLowerCase());
    if (texts.some((t) => !t)) errors.push(`${tag}: empty option`);
    if (new Set(texts).size !== 4) errors.push(`${tag}: duplicate option text`);
    for (const l of LETTERS) if (BANNED_OPTIONS.test(String(o[l] ?? ""))) errors.push(`${tag}: option ${l} is an "all/none of the above" style option`);
    const cor = q.correct;
    if (!Array.isArray(cor) || cor.length !== 1 || !LETTERS.includes(cor[0])) errors.push(`${tag}: correct must be exactly one of A-D`);
    else {
      letterCount[cor[0]] = (letterCount[cor[0]] ?? 0) + 1;
      const wrong = LETTERS.filter((l) => l !== cor[0]);
      const dm = q.distractorMistakeType || {};
      if (Object.keys(dm).sort().join() !== wrong.join()) errors.push(`${tag}: distractorMistakeType keys must be exactly [${wrong}]`);
      for (const [k, v] of Object.entries(dm)) if (!MISTAKE_TYPES.includes(v)) errors.push(`${tag}: bad mistake type "${v}" for ${k}`);
    }
    if (i > 0 && qs[i - 1].topic === q.topic) errors.push(`${tag}: same topic as previous question (${q.topic})`);
    if (JSON.stringify(q).includes("\u2014")) errors.push(`${tag}: contains an em dash`);
  });

  for (const [t, [want]] of Object.entries(MIX)) {
    if ((topicCount[t] ?? 0) !== want) errors.push(`topic ${t}: expected ${want} questions, got ${topicCount[t] ?? 0}`);
  }
  const inRange = (what, n, [min, max]) => {
    if (n < min || n > max) errors.push(`${what}: ${n} questions, expected ${min}-${max}`);
  };
  inRange("Bihar", bihar, BIHAR_RANGE);
  inRange("dated current affairs", recent, RECENT_RANGE);
  for (const [d, range] of Object.entries(DIFFICULTY)) inRange(`difficulty ${d}`, diffCount[d] ?? 0, range);
  for (const l of LETTERS) {
    const c = letterCount[l] ?? 0;
    if (c < 4 || c > 8) errors.push(`answer ${l} is correct ${c} times (keep each letter between 4 and 8)`);
  }
  return { errors, data };
}

function main() {
  const args = process.argv.slice(2).map(Number).filter(Boolean);
  let files = [];
  try {
    files = fs.readdirSync(DIR);
  } catch {
    console.log("no data/gk_questions directory");
    process.exit(1);
  }
  files = files
    .filter((f) => /^set-\d+\.json$/.test(f))
    .filter((f) => !args.length || args.includes(Number(f.match(/\d+/)[0])))
    .sort();
  let failed = 0;
  const seenText = new Map();
  const seenConcept = new Map();
  files.forEach((f, i) => {
    if (!args.length && f !== `set-${String(i + 1).padStart(2, "0")}.json`) console.log(`! ${f}: set numbers must be consecutive from 01`);
    const { errors, data } = validateSet(path.join(DIR, f));
    for (const q of data?.questions ?? []) {
      // Generic stems ("कौन-सा युग्म सही सुमेलित है?") repeat, so a repeat is the same stem with the same options.
      const textKey = norm(q.question) + "|" + LETTERS.map((l) => norm(q.options?.[l] ?? "")).sort().join("|");
      const conceptKey = `${q.topic}|${norm(q.concept)}`;
      if (seenText.has(textKey)) errors.push(`${q.id}: same question as ${seenText.get(textKey)}`);
      else seenText.set(textKey, q.id);
      if (seenConcept.has(conceptKey)) errors.push(`${q.id}: same concept "${q.concept}" as ${seenConcept.get(conceptKey)}`);
      else seenConcept.set(conceptKey, q.id);
    }
    if (errors.length) failed++;
    console.log(`${errors.length ? "FAIL" : "PASS"} ${f}`);
    errors.forEach((e) => console.log(`   x ${e}`));
  });
  if (!files.length) console.log("no GK/GS set files found");
  console.log(`\n${files.length - failed}/${files.length} GK/GS sets passed`);
  process.exit(failed || !files.length ? 1 : 0);
}

main();
