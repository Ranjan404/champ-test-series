import { describe, expect, it } from "vitest";
import { applyReset, isUnlocked, startPractice, submitPractice } from "@/lib/progress";
import { emptyProgress, upgradeProgress } from "@/lib/store";
import { buildSetList, buildSetReport } from "@/lib/report";
import { getAllGkSets, getGkSet, parseGkSetId, gkSetCount, gkTrack } from "@/lib/gk";
import { GK_VERSION, type OptionKey, type Progress } from "@/lib/types";

describe("GK/GS sets", () => {
  it("every set file loads with 25 Hindi single-answer questions", async () => {
    const total = await gkSetCount();
    expect(total).toBeGreaterThan(0);
    const sets = await getAllGkSets();
    expect(sets).toHaveLength(total);
    for (const s of sets) {
      expect(s.questions).toHaveLength(25);
      for (const q of s.questions) {
        expect(q.source).toBe("Generated");
        expect(q.question).toMatch(/[\u0900-\u097F]/);
        expect(q.type).toBe("single");
        expect(q.id.startsWith(`G${String(s.setId).padStart(2, "0")}-`)).toBe(true);
      }
    }
  });

  it("parses only existing set numbers", async () => {
    const total = await gkSetCount();
    expect(await parseGkSetId("1")).toBe(1);
    expect(await parseGkSetId(String(total))).toBe(total);
    expect(await parseGkSetId(String(total + 1))).toBeNull();
    expect(await parseGkSetId("0")).toBeNull();
    expect(await parseGkSetId("abc")).toBeNull();
  });

  it("keeps GK/GS progress separate from practice progress", async () => {
    const total = await gkSetCount();
    const set1 = (await getGkSet(1))!;
    const p = emptyProgress();
    const track = gkTrack(p);
    expect(p.gk).toBe(track);

    startPractice(track, set1, Date.now(), total);
    const answers = Object.fromEntries(set1.questions.map((q) => [q.id, q.correct as OptionKey[]]));
    const out = submitPractice(track, set1, answers, Date.now() + 1000, total);
    expect(out.score).toBe(25);
    expect(out.nextUnlocked).toBe(2);

    // Practice and PYQ sets are untouched.
    expect(p.pyq).toBeUndefined();
    expect(p.unlockedUpTo).toBe(1);
    expect(p.sets).toEqual({});
    expect(p.history).toEqual([]);

    expect(isUnlocked(track, 2, total)).toBe(true);
    const list = buildSetList(track, await getAllGkSets(), total);
    expect(list).toHaveLength(total);
    expect(list[0].status).toBe("completed");
    const report = buildSetReport(set1, track, await getAllGkSets(), total);
    expect(report.pyq).toBeNull();

    applyReset(track, 1, total);
    expect(track.sets[1]).toBeUndefined();
    expect(track.unlockedUpTo).toBe(2);
  });

  it("does not unlock past the last GK/GS set", async () => {
    const total = await gkSetCount();
    const last = (await getGkSet(total))!;
    const track = gkTrack(emptyProgress());
    track.unlockedUpTo = total;
    startPractice(track, last, Date.now(), total);
    const out = submitPractice(track, last, {}, Date.now() + 1000, total);
    expect(out.nextUnlocked).toBeNull();
    expect(track.unlockedUpTo).toBe(total);
    expect(buildSetReport(last, track, [last], total).hasNextSet).toBe(false);
  });

  it("archives results made on the old GK/GS questions once and keeps unlocked sets", () => {
    const history = [{ setId: 1, attemptNo: 1, score: 18, correct: 18, incorrect: 0, notAttempted: 7, wrong: [], date: "2026-11-05T00:00:00Z" }];
    const old = {
      practiceVersion: 2,
      unlockedUpTo: 4,
      sets: { "2": { status: "completed" } },
      history: [],
      gk: { unlockedUpTo: 9, sets: { "1": { status: "completed", answers: { "G01-Q01": ["A"] } } }, history },
    } as unknown as Progress;
    const p = upgradeProgress(old);
    expect(p.gk).toEqual({ unlockedUpTo: 9, sets: {}, history: [] });
    expect(p.gkVersion).toBe(GK_VERSION);
    expect(p.gkArchive).toHaveLength(1);
    expect(p.gkArchive![0]).toMatchObject({ version: 1, history: [{ score: 18 }] });
    expect(p.sets).toHaveProperty("2"); // current practice results are untouched
    upgradeProgress(p);
    expect(p.gkArchive).toHaveLength(1);
  });

  it("has 50 sets in the TRE mix, without maths", async () => {
    const sets = await getAllGkSets();
    expect(sets).toHaveLength(50);
    for (const s of sets) {
      const n: Record<string, number> = {};
      for (const q of s.questions) n[q.topic] = (n[q.topic] ?? 0) + 1;
      expect(n).toEqual({ "सामान्य विज्ञान": 6, "समसामयिकी एवं सामान्य जागरूकता": 7, "भूगोल एवं पर्यावरण": 6, "आधुनिक भारत का इतिहास": 6 });
    }
  });
});
