# Achievements

Small milestones read from the learner's own progress: lessons opened, exercises solved, levels and courses worked through. They exist to encourage learning, and only that.

## The rules

- **Nothing commercial, ever.** No achievement mentions or rewards tutors, paid services, purchases, upgrades, sign-ups, sharing or inviting. They reward learning only. Each site's tests check its strings against a list of such words.
- **Encourage, never pressure.** No streaks, no rankings, no leaderboards, no deadlines, no timers, no "you'll lose it". An achievement, once unlocked, stays unlocked: if a site later adds lessons to a course, nobody loses anything.
- **Opt-in and private.** Achievements are part of progress tracking, which is off by default (`@lumenary/core/progress`). While it is off nothing is recorded and no achievement exists; switching it off, or deleting saved progress, deletes the achievements too. Everything stays in the browser's `localStorage`; nothing is sent anywhere.
- **Truthful.** Every achievement is measured from what the site records, nothing else. An exercise counts for a lesson only where the learner solved it there (see below).

## What is recorded

`@lumenary/core/progress` keeps, under `lumenary:progress:v1`:

- `lessons`: each lesson visited, by its progress key. A course's lesson is `"<course path>/<slug>"` (`lessonKey`), recorded by `CourseLessonPage` when the page is opened.
- `exercises`: each exercise answered, by id: whether it has been solved, how many attempts, and (since 0.2.0) `in`, the lessons where it was answered correctly. `ExerciseCard` records it; a rendered exercise carries its lesson's key as `place`. Exercise ids are only unique within a lesson, so `in` is what credits a solved exercise to the right lesson. Records from before 0.2.0 have no `in`: they count in the totals ("solve ten exercises") but not for a lesson, level or course.
- `trails`: trails visited (Lumenary Scientia's Wonder Trails).
- Anything a site keeps beside them, in a namespace of its own (Lumenary Lingua's `vocab`, its words practised). The core's `load`, `replaceAll`, download and import keep such namespaces as they are; switching progress off or deleting it removes them with the rest.

Achievements are kept beside it, under `lumenary:achievements:v1`: `{ version: 1, unlocked: { "<id>": "<ISO date unlocked>" } }`.

## How it works

1. **The catalogue.** At build time a site describes what it teaches: courses (with an optional `group`, a subject), their levels, each lesson's progress key and its number of distinct exercises, and trails. `achievementCatalogue(courseLoader)` (`@lumenary/core/achievements/catalogue`) builds it from a course loader. The site serves it as static JSON from a route handler (`src/app/achievements.json/route.ts`, `export const dynamic = "force-static"`), and passes it to its progress page.
2. **Facts.** `factsOf(store, catalogue)` derives what achievements measure: lessons visited, exercises solved, trails, and, per course, level and lesson, how many lessons were opened and how many exercises solved there.
3. **Achievements.** A site lists its own, each `{ id, group, measure }`, built from the measures in `engine.ts`: `lessonsVisited(n)`, `exercisesSolved(n)`, `trailsVisited(n?)`, `lessonCompleted()`, `levelExplored(level?)`, `levelCompleted(level?)`, `courseExplored(group?)`, `courseCompleted(group?)`, `coursesStarted(n, group?)`, `groupsStarted(n?)`, `levelsSampled(course, n?)`. "A level" or "a course" means any one of them, and the progress shown is the one nearest to done. Ids are frozen: never rename or reuse one, since learners' browsers store them. Each site's tests pin its list.
4. **A site's own measures** (since 0.4.0). `custom(read)` measures records a site keeps in progress itself: `read(progress, site)` gets the progress store as saved, with the site's namespaces (type it as the site keeps it, `custom<MyStore, MyData>`), and the catalogue's `site` data, and returns `{ have, need }`. The site puts in `site` whatever totals the measure needs, built at build time (`achievementCatalogue(loader, { site })`), so a goal is known before the learner starts. `factsOf` passes both on as `facts.progress` and `facts.site`; the core never reads them. The same rules hold: count only what the learner has done, nothing timed, nothing in a row, nothing compared.
5. **Unlocking.** `AchievementNotice`, once in the layout, evaluates the achievements when the page loads and whenever progress changes on it, fetching the catalogue only while progress is on. Newly met achievements are stored with the date and announced: a status message (`role="status"`, `aria-live="polite"`), silent and without motion, which stays until the learner dismisses it and links to the progress page.
6. **The list.** `AchievementList` shows them all, grouped, with "X of Y unlocked", the date of each one unlocked, and the progress towards each one not yet ("Not yet", "3 of 10", and a bar that is only decoration). Nothing depends on colour alone.

## Strings

The core's catalogue has the shared strings (`achievements.*`: headings, counts, the notice, the groups `lessons`, `exercises`, `levels`, `courses`) and the progress page's (`progress.*`). A site adds `achievements.titles.<id>` and `achievements.descriptions.<id>` for each of its achievements, and headings for any other group. The layout passes `achievements.notice` and `achievements.titles` to its `I18nProvider` for the notice; the progress page passes `progress` and `achievements`.
