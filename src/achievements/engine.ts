import type { ProgressStore } from "../progress";

/**
 * Achievements: small milestones read from the learner's own progress (`@lumenary/core/progress`).
 * This file is the pure part: no browser, no storage. A site defines its achievements as data, each
 * a measure over `AchievementFacts`, which `factsOf` derives from the progress store and the site's
 * catalogue (its courses, levels and lessons, built at build time). Nothing here is commercial, timed
 * or competitive: an achievement only ever counts what the learner has opened or solved.
 */

/** A lesson in the catalogue: its progress key and how many distinct exercises it has. */
export interface CatalogueLesson {
  key: string;
  exercises: number;
}
export interface CatalogueLevel {
  id: string;
  lessons: CatalogueLesson[];
}
/** A course: its key (its site path), the subject it belongs to, if the site groups courses, and its levels. */
export interface CatalogueCourse {
  key: string;
  group?: string;
  levels: CatalogueLevel[];
}
/** What a site teaches, as achievements need it. Served as JSON (see `@lumenary/core/achievements/catalogue`). */
export interface AchievementCatalogue {
  version: 1;
  courses: CatalogueCourse[];
  /** Trail slugs, for a site with trails. */
  trails?: string[];
  /**
   * Since 0.4.0: whatever a site's own measures (`custom`) need beyond its courses and trails, for example
   * how many words each level teaches. The core never reads it; `achievementCatalogue(loader, { site })` adds it.
   */
  site?: unknown;
}

/** Progress towards a goal: `have` out of `need`. */
export interface Tally {
  have: number;
  need: number;
}
export const tally = (have: number, need: number): Tally => ({ have, need });

export interface LessonFacts {
  key: string;
  visited: boolean;
  exercises: Tally;
}
export interface LevelFacts {
  id: string;
  lessons: Tally;
  exercises: Tally;
}
export interface CourseFacts {
  key: string;
  group?: string;
  lessons: Tally;
  exercises: Tally;
  levels: LevelFacts[];
  lessonList: LessonFacts[];
}
/** Everything an achievement may measure. */
export interface AchievementFacts {
  /** Lessons visited, any of them. */
  lessons: number;
  /** Exercises solved, any of them (old records included). */
  exercises: number;
  /** Trails visited, any of them, and the catalogue's trails visited. */
  trails: number;
  catalogueTrails: Tally;
  courses: CourseFacts[];
  /**
   * Since 0.4.0, for a site's own measures (`custom`): the progress store as saved, with any records the
   * site keeps beside the core's (`lessons`, `exercises`, `trails`), and the catalogue's `site` data.
   * Optional only so that facts written by hand stay valid; `factsOf` always sets `progress`.
   */
  progress?: ProgressStore;
  site?: unknown;
}

const sum = (xs: Tally[]): Tally => ({ have: xs.reduce((n, x) => n + x.have, 0), need: xs.reduce((n, x) => n + x.need, 0) });

/**
 * The facts in a progress store, read against a catalogue. An exercise counts for a lesson only when its
 * record says it was solved there (`in`), so an exercise id shared by two lessons is never credited to
 * the wrong one, and records from before lessons were recorded count only in the totals.
 */
export function factsOf(store: ProgressStore, catalogue: AchievementCatalogue): AchievementFacts {
  const solvedIn = new Map<string, number>();
  let solved = 0;
  for (const rec of Object.values(store.exercises ?? {})) {
    if (!rec?.solved) continue;
    solved++;
    for (const place of new Set(rec.in ?? [])) solvedIn.set(place, (solvedIn.get(place) ?? 0) + 1);
  }
  const visited = store.lessons ?? {};
  const courses = catalogue.courses.map((c): CourseFacts => {
    const lessonList: LessonFacts[] = [];
    const levels = c.levels.map((level): LevelFacts => {
      const ls = level.lessons.map((l): LessonFacts => ({ key: l.key, visited: l.key in visited, exercises: tally(Math.min(solvedIn.get(l.key) ?? 0, l.exercises), l.exercises) }));
      lessonList.push(...ls);
      return { id: level.id, lessons: tally(ls.filter((l) => l.visited).length, ls.length), exercises: sum(ls.map((l) => l.exercises)) };
    });
    return { key: c.key, group: c.group, lessons: sum(levels.map((l) => l.lessons)), exercises: sum(levels.map((l) => l.exercises)), levels, lessonList };
  });
  const trails = store.trails ?? {};
  const catalogueTrails = catalogue.trails ?? [];
  return {
    lessons: Object.keys(visited).length,
    exercises: solved,
    trails: Object.keys(trails).length,
    catalogueTrails: tally(catalogueTrails.filter((t) => t in trails).length, catalogueTrails.length),
    courses,
    progress: store,
    ...(catalogue.site !== undefined ? { site: catalogue.site } : {}),
  };
}

/**
 * The tally nearest to its goal (the highest share done; on a tie, the most done), for "complete one
 * of these" achievements. Goals of zero are ignored; with none left, the goal cannot be met.
 */
export function closest(tallies: Tally[]): Tally {
  let best: Tally | null = null;
  for (const t of tallies) {
    if (t.need <= 0) continue;
    if (!best || t.have / t.need > best.have / best.need || (t.have / t.need === best.have / best.need && t.have > best.have)) best = t;
  }
  return best ?? tally(0, 1);
}

/** An achievement: a frozen id (never renamed or reused), the group it is listed under, and its measure. */
export interface Achievement {
  id: string;
  group: string;
  measure: (facts: AchievementFacts) => Tally;
}

export interface AchievementResult extends Tally {
  id: string;
  group: string;
  met: boolean;
}

/** Each achievement's progress: `have` is capped at `need`, and `met` once it gets there. */
export function evaluate(defs: readonly Achievement[], facts: AchievementFacts): AchievementResult[] {
  return defs.map((d) => {
    const { have, need } = d.measure(facts);
    const goal = Math.max(1, need);
    const done = Math.max(0, Math.min(have, goal));
    return { id: d.id, group: d.group, have: done, need: goal, met: done >= goal };
  });
}

/**
 * The unlocked achievements after an evaluation (pure): those already unlocked keep their date, and those
 * met for the first time are added with `now`. An achievement stays unlocked once earned, even if the
 * site later adds lessons to a course; only clearing progress, or switching it off, removes it.
 */
export function reconcile(unlocked: Readonly<Record<string, string>>, results: readonly AchievementResult[], now: string): { unlocked: Record<string, string>; added: string[] } {
  const next = { ...unlocked };
  const added: string[] = [];
  for (const r of results)
    if (r.met && !(r.id in next)) {
      next[r.id] = now;
      added.push(r.id);
    }
  return { unlocked: next, added };
}

/* Measures a site can build its achievements from. "A course" means any one course of the site. */

/** Lessons visited, at least `n`. */
export const lessonsVisited = (n: number) => (f: AchievementFacts) => tally(f.lessons, n);
/** Exercises solved, at least `n`. */
export const exercisesSolved = (n: number) => (f: AchievementFacts) => tally(f.exercises, n);
/** Trails visited, at least `n`, or every trail in the catalogue. */
export const trailsVisited = (n?: number) => (f: AchievementFacts) => (n === undefined ? f.catalogueTrails : tally(f.trails, n));
/** Every exercise of one lesson solved. */
export const lessonCompleted = () => (f: AchievementFacts) => closest(f.courses.flatMap((c) => c.lessonList.map((l) => l.exercises)));
/** Every lesson of one level visited; with `level`, a level with that id ("a1"). */
export const levelExplored = (level?: string) => (f: AchievementFacts) => closest(f.courses.flatMap((c) => c.levels.filter((l) => level === undefined || l.id === level).map((l) => l.lessons)));
/** Every exercise of one level solved; with `level`, a level with that id. */
export const levelCompleted = (level?: string) => (f: AchievementFacts) => closest(f.courses.flatMap((c) => c.levels.filter((l) => level === undefined || l.id === level).map((l) => l.exercises)));
/** Every lesson of one course visited (optionally only courses of a group). */
export const courseExplored = (group?: string) => (f: AchievementFacts) => closest(f.courses.filter((c) => group === undefined || c.group === group).map((c) => c.lessons));
/** Every exercise of one course solved. */
export const courseCompleted = (group?: string) => (f: AchievementFacts) => closest(f.courses.filter((c) => group === undefined || c.group === group).map((c) => c.exercises));

const started = (c: CourseFacts) => c.lessons.have > 0 || c.exercises.have > 0;
/** Courses with a lesson visited or an exercise solved in them, at least `n` (optionally only courses of a group). */
export const coursesStarted = (n: number, group?: string) => (f: AchievementFacts) => tally(f.courses.filter((c) => (group === undefined || c.group === group) && started(c)).length, n);
/** Groups (subjects) with a course started in them: at least `n`, or all of them. */
export const groupsStarted = (n?: number) => (f: AchievementFacts) => {
  const groups = new Set(f.courses.map((c) => c.group).filter((g): g is string => g !== undefined));
  const begun = new Set(f.courses.filter(started).map((c) => c.group).filter((g): g is string => g !== undefined));
  return tally(begun.size, n ?? groups.size);
};
/** Levels of one course with a lesson visited: at least `n`, or all of them. */
export const levelsSampled = (course: string, n?: number) => (f: AchievementFacts) => {
  const c = f.courses.find((x) => x.key === course);
  if (!c) return tally(0, 1);
  return tally(c.levels.filter((l) => l.lessons.have > 0).length, n ?? c.levels.length);
};

/**
 * Since 0.4.0: a site's own measure, over records it keeps in progress beside the core's. `read` gets the
 * progress store as saved (typed as the site keeps it, `P`) and the catalogue's `site` data (`S`, or
 * `undefined` if the catalogue has none), and returns progress towards the goal. Like every measure it
 * may count only what the learner has done (never time, streaks or comparisons), and it sees nothing
 * while progress is off, since nothing is saved then. For example, Lingua's words written:
 *
 *   custom<StoreWithVocab>((p) => tally(Object.values(p.vocab ?? {}).filter((r) => r.right > 0).length, 50))
 */
export function custom<P extends ProgressStore = ProgressStore, S = unknown>(read: (progress: P, site: S | undefined) => Tally): (f: AchievementFacts) => Tally {
  return (f) => read((f.progress ?? { version: 1, lessons: {}, exercises: {}, trails: {} }) as P, f.site as S | undefined);
}

/** Problems with a list of achievements: ids that are not kebab-case, or are used twice. */
export function checkAchievements(defs: readonly Achievement[]): string[] {
  const problems: string[] = [];
  const seen = new Set<string>();
  for (const d of defs) {
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(d.id)) problems.push(`${d.id}: ids are kebab-case`);
    if (seen.has(d.id)) problems.push(`${d.id}: used twice`);
    seen.add(d.id);
  }
  return problems;
}
