/**
 * Achievements (src/achievements/engine.ts and store.ts) and the progress store they read: the facts
 * derived from progress, the measures, unlocking, and storage beside progress, cleared with it.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  checkAchievements,
  closest,
  courseCompleted,
  courseExplored,
  coursesStarted,
  custom,
  evaluate,
  exercisesSolved,
  factsOf,
  groupsStarted,
  lessonCompleted,
  lessonsVisited,
  levelCompleted,
  levelExplored,
  levelsSampled,
  reconcile,
  tally,
  trailsVisited,
  type Achievement,
  type AchievementCatalogue,
  type AchievementFacts,
} from "../src/achievements/engine";
import { achievementCatalogue, courseCatalogue } from "../src/achievements/catalogue";
import { createCourseLoader } from "../src/course/loader";
import { ACHIEVEMENTS_KEY, clearAll, emptyProgress, isEnabled, load, recordAttempt, recordLesson, setEnabled, withAttempt, type ProgressStore } from "../src/progress";
import { loadUnlocked, syncAchievements } from "../src/achievements/store";
import { lessonKey } from "../src/progress-keys";

const catalogue: AchievementCatalogue = {
  version: 1,
  courses: [
    {
      key: "spanish",
      group: "languages",
      levels: [
        { id: "a1", lessons: [{ key: "spanish/hello", exercises: 2 }, { key: "spanish/numbers", exercises: 1 }] },
        { id: "a2", lessons: [{ key: "spanish/past", exercises: 3 }] },
      ],
    },
    { key: "ingles", group: "languages", levels: [{ id: "a1", lessons: [{ key: "ingles/hola", exercises: 2 }] }] },
    { key: "math", group: "mathematics", levels: [{ id: "k2", lessons: [{ key: "counting", exercises: 0 }] }] },
  ],
  trails: ["primes-forever", "clock-arithmetic"],
};

const at = "2026-12-01T10:00:00.000Z";
const store = (s: Partial<ProgressStore>): ProgressStore => ({ ...emptyProgress(), ...s });
const solved = (...places: string[]) => ({ solved: true, attempts: 1, updatedAt: at, ...(places.length ? { in: places } : {}) });

describe("the progress store", () => {
  it("credits a right answer to the lesson it was given in, and only a right one", () => {
    let s = withAttempt(emptyProgress(), "greet", false, "spanish/hello", at);
    expect(s.exercises.greet).toEqual({ solved: false, attempts: 1, updatedAt: at });
    s = withAttempt(s, "greet", true, "spanish/hello", at);
    s = withAttempt(s, "greet", true, "ingles/hola", at);
    s = withAttempt(s, "greet", false, "spanish/numbers", at);
    expect(s.exercises.greet).toEqual({ solved: true, attempts: 4, updatedAt: at, in: ["spanish/hello", "ingles/hola"] });
  });
  it("keeps records without a lesson as they were", () => {
    expect(withAttempt(emptyProgress(), "x", true, undefined, at).exercises.x).toEqual({ solved: true, attempts: 1, updatedAt: at });
  });
  it("keys a course's lessons by course path and slug", () => {
    expect(lessonKey("cs/languages/rust", "ownership")).toBe("cs/languages/rust/ownership");
  });
});

describe("facts", () => {
  it("count everything visited and solved, old records included", () => {
    const f = factsOf(store({ lessons: { "spanish/hello": { visitedAt: at }, "old-lesson": { visitedAt: at } }, exercises: { a: solved(), b: solved("spanish/hello"), c: { solved: false, attempts: 3, updatedAt: at } }, trails: { "primes-forever": { visitedAt: at }, gone: { visitedAt: at } } }), catalogue);
    expect(f.lessons).toBe(2);
    expect(f.exercises).toBe(2);
    expect(f.trails).toBe(2);
    expect(f.catalogueTrails).toEqual(tally(1, 2));
  });
  it("credit an exercise to a lesson only where its record says it was solved", () => {
    const f = factsOf(store({ exercises: { a: solved(), b: solved("spanish/hello"), c: solved("spanish/hello", "ingles/hola") } }), catalogue);
    const spanish = f.courses.find((c) => c.key === "spanish")!;
    expect(spanish.lessonList[0]).toEqual({ key: "spanish/hello", visited: false, exercises: tally(2, 2) });
    expect(spanish.levels[0]!.exercises).toEqual(tally(2, 3));
    expect(spanish.exercises).toEqual(tally(2, 6));
    expect(f.courses.find((c) => c.key === "ingles")!.exercises).toEqual(tally(1, 2));
  });
  it("never count more exercises in a lesson than it has", () => {
    const f = factsOf(store({ exercises: { a: solved("spanish/numbers"), b: solved("spanish/numbers") } }), catalogue);
    expect(f.courses[0]!.lessonList[1]!.exercises).toEqual(tally(1, 1));
  });
  it("cope with an empty or partial store", () => {
    const f = factsOf({ version: 1 } as ProgressStore, catalogue);
    expect(f.lessons + f.exercises + f.trails).toBe(0);
  });
});

describe("measures", () => {
  const f = factsOf(
    store({
      lessons: { "spanish/hello": { visitedAt: at }, "spanish/numbers": { visitedAt: at }, counting: { visitedAt: at } },
      exercises: { a: solved("spanish/hello"), b: solved("spanish/hello"), c: solved("spanish/past") },
      trails: { "primes-forever": { visitedAt: at } },
    }),
    catalogue,
  );
  it("count lessons, exercises and trails", () => {
    expect(lessonsVisited(10)(f)).toEqual(tally(3, 10));
    expect(exercisesSolved(3)(f)).toEqual(tally(3, 3));
    expect(trailsVisited(1)(f)).toEqual(tally(1, 1));
    expect(trailsVisited()(f)).toEqual(tally(1, 2));
  });
  it("take the lesson, level or course nearest to done", () => {
    expect(lessonCompleted()(f)).toEqual(tally(2, 2));
    expect(levelExplored()(f)).toEqual(tally(2, 2));
    expect(levelExplored("a2")(f)).toEqual(tally(0, 1));
    expect(levelCompleted("a1")(f)).toEqual(tally(2, 3));
    expect(courseExplored()(f)).toEqual(tally(1, 1));
    expect(courseExplored("languages")(f)).toEqual(tally(2, 3));
    expect(courseCompleted("languages")(f)).toEqual(tally(3, 6));
  });
  it("count courses and groups begun, and levels sampled", () => {
    expect(coursesStarted(2)(f)).toEqual(tally(2, 2));
    expect(coursesStarted(2, "languages")(f)).toEqual(tally(1, 2));
    expect(groupsStarted()(f)).toEqual(tally(2, 2));
    expect(levelsSampled("spanish")(f)).toEqual(tally(1, 2));
    expect(levelsSampled("nowhere")(f)).toEqual(tally(0, 1));
  });
  it("ignore goals of nothing, and cannot be met with nothing to measure", () => {
    expect(closest([tally(0, 0), tally(1, 4)])).toEqual(tally(1, 4));
    expect(closest([])).toEqual(tally(0, 1));
    expect(levelCompleted("k2")(f)).toEqual(tally(0, 1));
  });
});

describe("a site's own measures", () => {
  /** A site that keeps words written beside the core's records, and says in its catalogue how many each course has. */
  type WordStore = ProgressStore & { words?: Record<string, { right: number }> };
  const words = (n: number) => custom<WordStore>((p) => tally(Object.values(p.words ?? {}).filter((r) => r.right > 0).length, n));
  const wholeCourse = custom<WordStore, { words: Record<string, number> }>((p, site) => tally(Object.keys(p.words ?? {}).filter((k) => k.startsWith("spanish/")).length, site?.words.spanish ?? 0));
  const withSite: AchievementCatalogue = { ...catalogue, site: { words: { spanish: 3 } } };
  it("read the site's own records, which the store keeps beside the core's", () => {
    const s: WordStore = { ...store({}), words: { "spanish/hola": { right: 1 }, "spanish/adiós": { right: 0 } } };
    expect(words(2)(factsOf(s, withSite))).toEqual(tally(1, 2));
    expect(factsOf(s, withSite).progress).toBe(s);
  });
  it("read the catalogue's site data, and see none without it", () => {
    const s: WordStore = { ...store({}), words: { "spanish/hola": { right: 1 } } };
    expect(wholeCourse(factsOf(s, withSite))).toEqual(tally(1, 3));
    expect(factsOf(s, catalogue).site).toBeUndefined();
    expect(wholeCourse(factsOf(s, catalogue))).toEqual(tally(1, 0));
    expect(evaluate([{ id: "every-word", group: "words", measure: wholeCourse }], factsOf(s, catalogue))[0]).toMatchObject({ have: 1, need: 1, met: true });
  });
  it("see an empty store in facts written by hand, and leave the core's measures as they were", () => {
    const f = factsOf(store({}), catalogue);
    const byHand: AchievementFacts = { lessons: f.lessons, exercises: f.exercises, trails: f.trails, catalogueTrails: f.catalogueTrails, courses: f.courses };
    expect(words(1)(byHand)).toEqual(tally(0, 1));
    expect(lessonsVisited(1)(byHand)).toEqual(lessonsVisited(1)(f));
  });
});

describe("evaluating and unlocking", () => {
  const defs: Achievement[] = [
    { id: "first-lesson", group: "lessons", measure: lessonsVisited(1) },
    { id: "exercises-10", group: "exercises", measure: exercisesSolved(10) },
  ];
  const f = factsOf(store({ lessons: { "spanish/hello": { visitedAt: at } }, exercises: Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`e${i}`, solved()])) }), catalogue);
  it("caps progress at the goal", () => {
    expect(evaluate(defs, f)).toEqual([
      { id: "first-lesson", group: "lessons", have: 1, need: 1, met: true },
      { id: "exercises-10", group: "exercises", have: 10, need: 10, met: true },
    ]);
  });
  it("adds new achievements with the date and keeps earlier dates", () => {
    const results = evaluate(defs, f);
    const first = reconcile({ "first-lesson": "2026-11-01T00:00:00.000Z" }, results, at);
    expect(first).toEqual({ unlocked: { "first-lesson": "2026-11-01T00:00:00.000Z", "exercises-10": at }, added: ["exercises-10"] });
    expect(reconcile(first.unlocked, results, "later").added).toEqual([]);
  });
  it("keeps an achievement once earned, even if its goal grows", () => {
    const notMet = evaluate(defs, factsOf(emptyProgress(), catalogue));
    expect(reconcile({ "exercises-10": at }, notMet, "later")).toEqual({ unlocked: { "exercises-10": at }, added: [] });
  });
  it("checks ids", () => {
    expect(checkAchievements(defs)).toEqual([]);
    expect(checkAchievements([...defs, defs[0]!, { id: "Bad_Id", group: "x", measure: lessonsVisited(1) }])).toEqual(["first-lesson: used twice", "Bad_Id: ids are kebab-case"]);
  });
});

describe("the catalogue of a site's courses", () => {
  const loader = createCourseLoader({ root: path.join(import.meta.dirname, "fixtures/courses") });
  it("lists each course's levels and lessons, keyed as progress records them, with distinct exercises", () => {
    const [demo] = courseCatalogue(loader, { group: () => "demo" });
    expect(demo!.key).toBe("demo");
    expect(demo!.group).toBe("demo");
    const lessons = demo!.levels.flatMap((l) => l.lessons);
    expect(lessons.map((l) => l.key)).toEqual(["demo/first-steps", "demo/next-steps"]);
    expect(lessons[0]!.exercises).toBeGreaterThan(0);
    expect(lessons[1]!.exercises).toBe(0);
  });
  it("carries a site's own data, only when it has some", () => {
    expect(achievementCatalogue(loader, { site: { words: { demo: 3 } } }).site).toEqual({ words: { demo: 3 } });
    expect("site" in achievementCatalogue(loader)).toBe(false);
  });
});

/** A browser's localStorage and window, enough for the store. */
class MemoryStorage {
  data = new Map<string, string>();
  getItem(k: string) {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.data.set(k, String(v));
  }
  removeItem(k: string) {
    this.data.delete(k);
  }
}

describe("storage beside progress", () => {
  const g = globalThis as unknown as { localStorage?: MemoryStorage; window?: EventTarget };
  let storage: MemoryStorage;
  const defs: Achievement[] = [
    { id: "first-lesson", group: "lessons", measure: lessonsVisited(1) },
    { id: "first-exercise", group: "exercises", measure: exercisesSolved(1) },
  ];
  const set = (name: string, value: unknown) => Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  beforeEach(() => {
    storage = new MemoryStorage();
    set("localStorage", storage);
    set("window", new EventTarget());
  });
  afterEach(() => {
    delete g.localStorage;
    delete g.window;
  });

  it("records nothing while progress is off (the default)", () => {
    expect(isEnabled()).toBe(false);
    recordLesson("spanish/hello");
    recordAttempt("a", true, "spanish/hello");
    expect(syncAchievements(defs, catalogue, at)).toEqual([]);
    expect([...storage.data.keys()]).toEqual([]);
  });
  it("unlocks from saved progress, once, with the date", () => {
    setEnabled(true);
    recordLesson("spanish/hello");
    expect(syncAchievements(defs, catalogue, at)).toEqual(["first-lesson"]);
    expect(syncAchievements(defs, catalogue, "later")).toEqual([]);
    recordAttempt("a", true, "spanish/hello");
    expect(load().exercises.a!.in).toEqual(["spanish/hello"]);
    expect(syncAchievements(defs, catalogue, "later")).toEqual(["first-exercise"]);
    expect(loadUnlocked()).toEqual({ "first-lesson": at, "first-exercise": "later" });
    expect(JSON.parse(storage.getItem(ACHIEVEMENTS_KEY)!)).toEqual({ version: 1, unlocked: { "first-lesson": at, "first-exercise": "later" } });
  });
  it("are deleted when progress is cleared or switched off", () => {
    setEnabled(true);
    recordLesson("spanish/hello");
    syncAchievements(defs, catalogue, at);
    clearAll();
    expect(loadUnlocked()).toEqual({});
    expect(isEnabled()).toBe(true);
    recordLesson("spanish/hello");
    syncAchievements(defs, catalogue, at);
    setEnabled(false);
    expect([...storage.data.keys()]).toEqual([]);
  });
  it("ignore a damaged file", () => {
    storage.setItem(ACHIEVEMENTS_KEY, "{not json");
    expect(loadUnlocked()).toEqual({});
    storage.setItem(ACHIEVEMENTS_KEY, JSON.stringify({ version: 2, unlocked: { x: at } }));
    expect(loadUnlocked()).toEqual({});
  });
});

describe("the shared strings for achievements", () => {
  const en = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, "../src/i18n/messages/en.json"), "utf8"));
  it("say nothing commercial or competitive", () => {
    const text = JSON.stringify(en.achievements);
    for (const word of [/\btutors?\b/i, /\bprep\b/i, /\bbuy\b/i, /\bprice/i, /\$/, /\btasks\b/i, /\bsubscri/i, /\bupgrade/i, /\bpremium\b/i, /\bpaid\b/i, /\bpay\b/i, /\bshare\b/i, /\binvite/i, /\bstreak/i, /\bleaderboard/i, /\brank/i, /\bpartner/i, /\bsign[ -]?up\b/i, /\bgideon\b/i])
      expect(text, String(word)).not.toMatch(word);
  });
});
