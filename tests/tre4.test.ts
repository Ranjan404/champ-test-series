import { describe, expect, it } from "vitest";
import { pausePractice, startPractice, submitPractice, timeUsedMs } from "@/lib/progress";
import { emptyProgress } from "@/lib/store";
import { getAllTre4Sets, getTre4Set, tre4SetCount, tre4Track } from "@/lib/tre4";
import { FULL_LENGTH_DURATION_SECONDS, type Question } from "@/lib/types";

const T0 = Date.parse("2026-12-25T10:00:00Z");

describe("TRE4 Full Length Tests", () => {
  it("has 7 tests with the TRE 4 mix: 9 English, 21 Hindi, 40 GK/GS including 6 maths, 80 computer", async () => {
    const sets = await getAllTre4Sets();
    expect(sets).toHaveLength(7);
    for (const s of sets) {
      expect(s.title).toBe(`TRE4 Full Length Test ${s.setId}`);
      expect(s.questions.map((q) => q.id)).toEqual(
        Array.from({ length: 150 }, (_, i) => `T${String(s.setId).padStart(2, "0")}-Q${String(i + 1).padStart(3, "0")}`),
      );
      expect(s.sections?.map(({ from, to }) => [from, to])).toEqual([[1, 30], [31, 70], [71, 150]]);
      const count = (list: Question[], topic: string) => list.filter((q) => q.topic === topic).length;
      expect(count(s.questions.slice(0, 30), "English Language")).toBe(9);
      expect(count(s.questions.slice(0, 30), "Hindi Language")).toBe(21);
      expect(count(s.questions.slice(30, 70), "Mathematics")).toBe(6);
    }
  });

  it("has four different real options, one answer and no repeated question", async () => {
    const seen = new Set<string>();
    for (const s of await getAllTre4Sets()) {
      for (const q of s.questions) {
        const options = (["A", "B", "C", "D"] as const).map((l) => q.options[l]);
        expect(new Set(options).size, q.id).toBe(4);
        expect(options.join("|"), q.id).not.toMatch(/more than one|all of the|none of the/i);
        expect(q.correct, q.id).toHaveLength(1);
        const key = [q.question, ...[...options].sort()].join("|");
        expect(seen.has(key), q.id).toBe(false);
        seen.add(key);
      }
    }
    expect(seen.size).toBe(1050);
  });

  it("scores +1 / -1/3 / 0, pauses its timer, unlocks the next test and stays separate from other tracks", async () => {
    const total = await tre4SetCount();
    const set = (await getTre4Set(1))!;
    const p = emptyProgress();
    const track = tre4Track(p);
    startPractice(track, set, T0, total, FULL_LENGTH_DURATION_SECONDS);
    pausePractice(track, set, null, T0 + 30_000);
    expect(timeUsedMs(track.sets[1], T0 + 3_600_000)).toBe(30_000);
    startPractice(track, set, T0 + 3_600_000, total, FULL_LENGTH_DURATION_SECONDS);

    const wrong = (q: Question) => (["A", "B", "C", "D"] as const).find((l) => !q.correct.includes(l))!;
    const answers = Object.fromEntries([
      ...set.questions.slice(0, 10).map((q) => [q.id, q.correct]),
      ...set.questions.slice(10, 13).map((q) => [q.id, [wrong(q)]]),
      [set.questions[13].id, ["E" as const]],
    ]);
    submitPractice(track, set, answers, T0 + 3_660_000, total);
    expect(track.sets[1]).toMatchObject({ status: "completed", correct: 10, incorrect: 3, notAttempted: 137 });
    expect(track.history.at(-1)?.score).toBeCloseTo(9);
    expect(track.unlockedUpTo).toBe(2);
    expect(p.fullLength).toBeUndefined();
    expect(p.unlockedUpTo).toBe(1);
  });
});
