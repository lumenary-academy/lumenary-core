"use client";

import { useEffect, useMemo, useState } from "react";
import { ACHIEVEMENTS_KEY, isEnabled, load, useProgress } from "../progress";
import { evaluate, factsOf, reconcile, type Achievement, type AchievementCatalogue, type AchievementResult } from "./engine";

/**
 * Where achievements are kept: beside progress, in this browser's localStorage only
 * (`lumenary:achievements:v1`: each unlocked achievement's id and the date it was unlocked). They are
 * written only while progress is switched on, and switching progress off or clearing it deletes them.
 */
export const ACHIEVEMENTS_EVENT = "lumenary:achievements";

interface UnlockedFile {
  version: 1;
  unlocked: Record<string, string>;
}

export function loadUnlocked(): Record<string, string> {
  try {
    const raw = localStorage.getItem(ACHIEVEMENTS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as UnlockedFile;
    if (parsed?.version !== 1 || !parsed.unlocked || typeof parsed.unlocked !== "object") return {};
    return Object.fromEntries(Object.entries(parsed.unlocked).filter(([, at]) => typeof at === "string"));
  } catch {
    return {};
  }
}

function saveUnlocked(unlocked: Record<string, string>) {
  try {
    localStorage.setItem(ACHIEVEMENTS_KEY, JSON.stringify({ version: 1, unlocked } satisfies UnlockedFile));
  } catch {}
  window.dispatchEvent(new Event(ACHIEVEMENTS_EVENT));
}

/**
 * Evaluates the achievements against the saved progress and records any newly met, with today's date.
 * Returns the ids it added. Does nothing while progress is off.
 */
export function syncAchievements(defs: readonly Achievement[], catalogue: AchievementCatalogue, now = new Date().toISOString()): string[] {
  if (!isEnabled()) return [];
  const results = evaluate(defs, factsOf(load(), catalogue));
  const { unlocked, added } = reconcile(loadUnlocked(), results, now);
  if (added.length > 0) saveUnlocked(unlocked);
  return added;
}

const catalogues = new Map<string, Promise<AchievementCatalogue | null>>();

/** The site's catalogue, fetched once per page from its static JSON (a failed fetch is retried next time). */
export function loadCatalogue(url: string): Promise<AchievementCatalogue | null> {
  let p = catalogues.get(url);
  if (!p) {
    p = fetch(url)
      .then((r) => (r.ok ? (r.json() as Promise<AchievementCatalogue>) : null))
      .catch(() => null)
      .then((c) => {
        if (!c || c.version !== 1) catalogues.delete(url);
        return c && c.version === 1 ? c : null;
      });
    catalogues.set(url, p);
  }
  return p;
}

export interface AchievementState extends AchievementResult {
  unlocked: boolean;
  /** When it was unlocked (ISO date), once recorded. */
  unlockedAt: string | null;
}

/** The achievements with the learner's progress towards each, for display. Re-renders when progress or achievements change. */
export function useAchievements(defs: readonly Achievement[], catalogue: AchievementCatalogue | null) {
  const { enabled, store } = useProgress();
  const [unlocked, setUnlocked] = useState<Record<string, string>>({});
  useEffect(() => {
    const sync = () => setUnlocked(loadUnlocked());
    sync();
    window.addEventListener(ACHIEVEMENTS_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(ACHIEVEMENTS_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, [enabled, store]);
  const results = useMemo(() => (catalogue ? evaluate(defs, factsOf(store, catalogue)) : []), [defs, store, catalogue]);
  const states: AchievementState[] = results.map((r) => ({ ...r, unlocked: r.met || r.id in unlocked, unlockedAt: unlocked[r.id] ?? null }));
  return { enabled, ready: catalogue !== null, achievements: states, unlocked: states.filter((s) => s.unlocked).length, total: states.length };
}
