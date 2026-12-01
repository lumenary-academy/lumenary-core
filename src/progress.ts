"use client";

import { useEffect, useState } from "react";

/**
 * Optional, privacy-preserving progress tracking. Off by default; when on,
 * everything stays in this browser's localStorage. No accounts, no network,
 * no streaks, no rankings.
 */
const KEY = "lumenary:progress:v1";
const ENABLED = "lumenary:progress:enabled";
/** The achievements unlocked (`@lumenary/core/achievements`). They are part of progress: turning it off or clearing it removes them too. */
export const ACHIEVEMENTS_KEY = "lumenary:achievements:v1";
/** Dispatched on `window` whenever progress is saved, switched on or off, or cleared. */
export const PROGRESS_EVENT = "lumenary:progress";
const EVENT = PROGRESS_EVENT;

export interface ExerciseRecord {
  solved: boolean;
  attempts: number;
  updatedAt: string;
  /**
   * The lessons (by their progress key, see `lessonKey`) where this exercise was answered correctly.
   * Recorded since 0.2.0; older records have none, and are not attributed to any lesson.
   */
  in?: string[];
}

export interface ProgressStore {
  version: 1;
  /** Visited lessons by key: a course's lesson is "<course path>/<slug>" (`lessonKey`); a site may keep its own keys (Lumenary Math's bare slugs). */
  lessons: Record<string, { visitedAt: string }>;
  exercises: Record<string, ExerciseRecord>;
  trails: Record<string, { visitedAt: string }>;
}

export const emptyProgress = (): ProgressStore => ({ version: 1, lessons: {}, exercises: {}, trails: {} });
const empty = emptyProgress;

export { lessonKey } from "./progress-keys";

/**
 * The store after one checked answer (pure). `lesson` is the progress key of the lesson the exercise
 * was answered in; a right answer adds it to the record's `in`.
 */
export function withAttempt(store: ProgressStore, id: string, solved: boolean, lesson: string | undefined, now: string): ProgressStore {
  const prev = store.exercises[id] ?? { solved: false, attempts: 0, updatedAt: "" };
  const places = new Set(prev.in ?? []);
  if (solved && lesson) places.add(lesson);
  const next: ExerciseRecord = { solved: prev.solved || solved, attempts: prev.attempts + 1, updatedAt: now };
  if (places.size > 0) next.in = [...places];
  return { ...store, exercises: { ...store.exercises, [id]: next } };
}

function safeGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function safeSet(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {}
}

export function isEnabled(): boolean {
  return safeGet(ENABLED) === "1";
}

export function setEnabled(on: boolean) {
  safeSet(ENABLED, on ? "1" : null);
  if (!on) {
    safeSet(KEY, null);
    safeSet(ACHIEVEMENTS_KEY, null);
  }
  window.dispatchEvent(new Event(EVENT));
}

export function load(): ProgressStore {
  const raw = safeGet(KEY);
  if (!raw) return empty();
  try {
    const parsed = JSON.parse(raw) as ProgressStore;
    return parsed.version === 1 ? { ...empty(), ...parsed } : empty();
  } catch {
    return empty();
  }
}

function save(store: ProgressStore) {
  if (!isEnabled()) return;
  safeSet(KEY, JSON.stringify(store));
  window.dispatchEvent(new Event(EVENT));
}

/** Records a visit to a lesson, by its progress key (`lessonKey(course.path, slug)` for a course's lesson). */
export function recordLesson(key: string) {
  if (!isEnabled()) return;
  const s = load();
  s.lessons[key] = { visitedAt: new Date().toISOString() };
  save(s);
}

export function recordTrail(slug: string) {
  if (!isEnabled()) return;
  const s = load();
  s.trails[slug] = { visitedAt: new Date().toISOString() };
  save(s);
}

/** Records a checked answer to exercise `id`; `lesson` is the progress key of the lesson it was answered in, if known. */
export function recordAttempt(id: string, solved: boolean, lesson?: string) {
  if (!isEnabled()) return;
  save(withAttempt(load(), id, solved, lesson, new Date().toISOString()));
}

export function replaceAll(store: ProgressStore) {
  save({ ...empty(), ...store, version: 1 });
}

/** Deletes all saved progress, and the achievements that came from it; progress stays switched on. */
export function clearAll() {
  safeSet(KEY, null);
  safeSet(ACHIEVEMENTS_KEY, null);
  window.dispatchEvent(new Event(EVENT));
}

export function useProgress() {
  const [state, setState] = useState<{ enabled: boolean; store: ProgressStore }>({ enabled: false, store: empty() });
  useEffect(() => {
    const sync = () => setState({ enabled: isEnabled(), store: load() });
    sync();
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  return state;
}
