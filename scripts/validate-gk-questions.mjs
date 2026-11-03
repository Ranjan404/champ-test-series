#!/usr/bin/env node
// Validates data/gk_questions/set-XX.json (Hindi GK/GS questions for BPSC TRE 4.0, 25 per set).
// Usage: node scripts/validate-gk-questions.mjs [setNumber ...]
// Every set has the exam-style topic mix in MIX, 5 Easy / 12 Medium / 8 Hard, single-answer questions only.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIR = path.join(ROOT, "data", "gk_questions");

const LUCENT = /^LUCENT_GK_2024#p\d{1,3}$/;
/** Topic mix per set: topic -> [questions per set, allowed sourceRef pattern], and sub-splits inside a topic
 * (subtopic prefix -> count per set). */
const MIX = {
  topics: {
    "इतिहास": [5, LUCENT],
    "भूगोल एवं पर्यावरण": [5, LUCENT],
    "भारतीय राजव्यवस्था": [3, LUCENT],
    "भारतीय अर्थव्यवस्था": [1, LUCENT],
    "सामान्य विज्ञान": [6, LUCENT],
    "विविध": [2, LUCENT],
    "बिहार सामान्य ज्ञान": [3, /^EXPERT#Bihar$/],
  },
  subs: {
    "इतिहास": { "प्राचीन भारत": 1, "मध्यकालीन भारत": 1, "आधुनिक भारत": 3 },
    "भूगोल एवं पर्यावरण": { "विश्व भूगोल": 2, "भारत का भूगोल": 3 },
    "सामान्य विज्ञान": { "भौतिकी": 2, "रसायन": 2, "जीव विज्ञान": 2 },
  },
};
const DIFFICULTY = { Easy: 5, Medium: 12, Hard: 8 };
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

  const { topics: TOPIC_MIX, subs: SUB_MIX } = MIX;
  const topicCount = {};
  const subCount = {};
  const diffCount = {};
  const letterCount = {};
  qs.forEach((q, i) => {
    const tag = `Q${i + 1}`;
    if (q.id !== `G${pad(n)}-Q${pad(i + 1)}`) errors.push(`${tag}: id should be G${pad(n)}-Q${pad(i + 1)}, got ${q.id}`);
    if (q.type !== "single") errors.push(`${tag}: GK/GS questions are single-answer only`);
    if (!(q.difficulty in DIFFICULTY)) errors.push(`${tag}: bad difficulty ${q.difficulty}`);
    diffCount[q.difficulty] = (diffCount[q.difficulty] ?? 0) + 1;
    const mix = TOPIC_MIX[q.topic];
    if (!mix) errors.push(`${tag}: unknown topic "${q.topic}"`);
    else {
      topicCount[q.topic] = (topicCount[q.topic] ?? 0) + 1;
      if (!mix[1].test(String(q.sourceRef))) errors.push(`${tag}: sourceRef "${q.sourceRef}" does not fit topic ${q.topic}`);
    }
    const subs = SUB_MIX[q.topic];
    if (subs) {
      const prefix = Object.keys(subs).find((s) => String(q.subtopic).startsWith(s));
      if (!prefix) errors.push(`${tag}: subtopic of ${q.topic} must start with one of ${Object.keys(subs).join(" / ")}`);
      else subCount[prefix] = (subCount[prefix] ?? 0) + 1;
    }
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

  for (const [t, [want]] of Object.entries(TOPIC_MIX)) {
    if ((topicCount[t] ?? 0) !== want) errors.push(`topic ${t}: expected ${want} questions, got ${topicCount[t] ?? 0}`);
  }
  for (const subs of Object.values(SUB_MIX)) {
    for (const [s, want] of Object.entries(subs)) {
      if ((subCount[s] ?? 0) !== want) errors.push(`subtopic ${s}: expected ${want} questions, got ${subCount[s] ?? 0}`);
    }
  }
  for (const [d, want] of Object.entries(DIFFICULTY)) {
    if ((diffCount[d] ?? 0) !== want) errors.push(`difficulty ${d}: expected ${want}, got ${diffCount[d] ?? 0}`);
  }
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
