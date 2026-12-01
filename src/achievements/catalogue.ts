import "server-only";
import { lessonKey } from "../progress-keys";
import type { CourseLoader, LoadedCourse } from "../course/loader";
import type { AchievementCatalogue, CatalogueCourse } from "./engine";

/**
 * A site's courses as achievements need them (server-only, at build time): each course by its path,
 * its levels in order, and each lesson's progress key (`lessonKey`) with its number of distinct
 * exercises. Serve it as static JSON from a route handler, for example `src/app/achievements.json/route.ts`:
 *
 *   export const dynamic = "force-static";
 *   export const GET = () => Response.json(achievementCatalogue(courses));
 */
export function courseCatalogue<E extends { id: string }>(loader: CourseLoader<E>, options: { group?: (c: LoadedCourse) => string | undefined } = {}): CatalogueCourse[] {
  return loader.getCourses().map((c) => ({
    key: c.path,
    ...(options.group?.(c) ? { group: options.group(c) } : {}),
    levels: c.course.levels.map((level) => ({
      id: level.id,
      lessons: level.lessons.map((slug) => ({ key: lessonKey(c.path, slug), exercises: new Set(loader.getCourseExercises(c, slug).map((e) => e.id)).size })),
    })),
  }));
}

/** The whole catalogue: the courses, the trails if any, and (since 0.4.0) `site`, data for the site's own measures (`custom`). */
export function achievementCatalogue<E extends { id: string }>(loader: CourseLoader<E>, options: { group?: (c: LoadedCourse) => string | undefined; trails?: string[]; site?: unknown } = {}): AchievementCatalogue {
  return { version: 1, courses: courseCatalogue(loader, options), ...(options.trails ? { trails: options.trails } : {}), ...(options.site !== undefined ? { site: options.site } : {}) };
}
