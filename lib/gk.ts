import fs from "node:fs/promises";
import path from "node:path";
import { gkSetSchema } from "./schemas";
import type { PracticeTrack, Progress, QuestionSet } from "./types";
import { dataDir } from "./store";

// GK/GS sets live in data/gk_questions/set-01.json ... set-NN.json: Hindi General Studies questions for BPSC TRE 4.0,
// 25 per set, in the topic mix of the real TRE papers (no maths). See the README for the mix.
// They work like practice sets (timer, sequential unlock, retake) but are tracked separately in `progress.gk`.

const cache = new Map<number, QuestionSet>();
let countCache: number | null = null;
const dir = () => path.join(dataDir(), "gk_questions");
const prod = () => process.env.NODE_ENV === "production";

/** Number of consecutive GK/GS set files present, starting at set-01. */
export async function gkSetCount(): Promise<number> {
  if (countCache !== null && prod()) return countCache;
  let files: string[] = [];
  try {
    files = await fs.readdir(dir());
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
  }
  const ids = new Set(files.map((f) => f.match(/^set-(\d{2})\.json$/)?.[1]).filter(Boolean).map(Number));
  let n = 0;
  while (ids.has(n + 1)) n++;
  countCache = n;
  return n;
}

/** Parses a route param like "3" into a GK/GS set number, or null. */
export async function parseGkSetId(raw: string): Promise<number | null> {
  if (!/^\d{1,2}$/.test(raw)) return null;
  const n = Number(raw);
  return n >= 1 && n <= (await gkSetCount()) ? n : null;
}

export async function getGkSet(setId: number): Promise<QuestionSet | null> {
  if (!Number.isInteger(setId) || setId < 1 || setId > 99) return null;
  const hit = cache.get(setId);
  if (hit && prod()) return hit;
  const file = path.join(dir(), `set-${String(setId).padStart(2, "0")}.json`);
  try {
    const parsed = gkSetSchema.parse(JSON.parse(await fs.readFile(file, "utf8"))) as QuestionSet;
    cache.set(setId, parsed);
    return parsed;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw e;
  }
}

export async function getAllGkSets(): Promise<QuestionSet[]> {
  const count = await gkSetCount();
  const sets = await Promise.all(Array.from({ length: count }, (_, i) => getGkSet(i + 1)));
  return sets.filter((s): s is QuestionSet => s !== null);
}

/** The user's GK/GS track, created on first use. Mutates `p` (call inside updateProgress, or on a copy you won't save). */
export function gkTrack(p: Progress): PracticeTrack {
  return (p.gk ??= { unlockedUpTo: 1, sets: {}, history: [] });
}
