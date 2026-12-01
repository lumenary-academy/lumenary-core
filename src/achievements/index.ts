/**
 * Achievements: small milestones read from the learner's own, optional progress. The engine (pure),
 * the browser store, and the list and notice components. Server code builds a site's catalogue with
 * `@lumenary/core/achievements/catalogue`.
 */
export {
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
  type AchievementResult,
  type CatalogueCourse,
  type CatalogueLesson,
  type CatalogueLevel,
  type CourseFacts,
  type LessonFacts,
  type LevelFacts,
  type Tally,
} from "./engine";
export { ACHIEVEMENTS_EVENT, loadCatalogue, loadUnlocked, syncAchievements, useAchievements, type AchievementState } from "./store";
export { AchievementList } from "./AchievementList";
export { AchievementNotice } from "./AchievementNotice";
export { ProgressSettings } from "./ProgressSettings";
