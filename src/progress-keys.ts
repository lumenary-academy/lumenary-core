/**
 * Progress keys, safe on the server as well as in the browser (`progress.ts` is a client module, whose
 * functions a server component cannot call).
 */

/** The progress key of a course's lesson: "<course path>/<slug>", for example "spanish/greetings". */
export const lessonKey = (coursePath: string, slug: string) => `${coursePath}/${slug}`;
