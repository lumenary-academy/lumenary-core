"use client";

import { Award, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useI18n } from "../i18n/client";
import { isEnabled, PROGRESS_EVENT } from "../progress";
import type { Achievement } from "./engine";
import { loadCatalogue, syncAchievements } from "./store";

const MAX_TITLES = 3;

/**
 * A small, polite notice when the learner unlocks an achievement on this page. It is silent (a status
 * message, no sound, no motion), stays until dismissed, and never appears while progress is off.
 * Put it once in the site's layout, inside the I18nProvider, with the `achievements.notice` and
 * `achievements.titles` messages. `catalogue` is the URL of the site's catalogue JSON; `href` its
 * progress page.
 */
export function AchievementNotice({ defs, catalogue, href }: { defs: readonly Achievement[]; catalogue: string; href: string }) {
  const { t, n } = useI18n();
  const [shown, setShown] = useState<string[]>([]);
  const dismiss = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let alive = true;
    const run = async () => {
      if (!isEnabled()) {
        setShown([]);
        return;
      }
      const c = await loadCatalogue(catalogue);
      if (!alive || !c) return;
      const added = syncAchievements(defs, c);
      if (added.length > 0) setShown((prev) => [...prev, ...added.filter((id) => !prev.includes(id))]);
    };
    void run();
    const onProgress = () => void run();
    window.addEventListener(PROGRESS_EVENT, onProgress);
    return () => {
      alive = false;
      window.removeEventListener(PROGRESS_EVENT, onProgress);
    };
  }, [defs, catalogue]);

  const close = () => {
    const hadFocus = dismiss.current !== null && document.activeElement === dismiss.current;
    setShown([]);
    if (hadFocus) document.getElementById("main")?.focus({ preventScroll: true });
  };

  return (
    <div role="status" aria-live="polite" aria-atomic="true" className="no-print pointer-events-none fixed inset-x-4 bottom-4 z-50 flex justify-end sm:inset-x-6">
      {shown.length > 0 && (
        <div className="card pointer-events-auto flex w-full max-w-sm gap-3 p-4 shadow-[var(--shadow-lg)]">
          <Award size={22} className="mt-0.5 shrink-0 text-good" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold uppercase tracking-wide text-good">{shown.length === 1 ? t("achievements.notice.one") : t("achievements.notice.many", { n: n(shown.length) })}</p>
            <ul className="mt-1 space-y-0.5">
              {shown.slice(0, MAX_TITLES).map((id) => (
                <li key={id} className="font-semibold text-ink">
                  {t(`achievements.titles.${id}`)}
                </li>
              ))}
            </ul>
            {shown.length > MAX_TITLES && <p className="text-sm text-ink-2">{t("achievements.notice.more", { n: n(shown.length - MAX_TITLES) })}</p>}
            <a href={href} className="link mt-2 inline-block text-sm">
              {t("achievements.notice.see")}
            </a>
          </div>
          <button
            ref={dismiss}
            type="button"
            onClick={close}
            aria-label={t("achievements.notice.dismiss")}
            title={t("achievements.notice.dismiss")}
            className="-me-1 -mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted hover:bg-paper-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
