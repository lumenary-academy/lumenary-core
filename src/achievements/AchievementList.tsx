"use client";

import { Award, CircleDashed } from "lucide-react";
import { useId } from "react";
import { LOCALE_META } from "../i18n/config";
import { useI18n } from "../i18n/client";
import type { Achievement, AchievementCatalogue } from "./engine";
import { useAchievements } from "./store";

/**
 * The achievements, unlocked and not yet, grouped as the site lists them, with "X of Y unlocked" and the
 * progress towards each. Shown only while progress is switched on. Titles and descriptions are the
 * site's messages `achievements.titles.<id>` and `achievements.descriptions.<id>`; group headings are
 * `achievements.groups.<group>`.
 */
export function AchievementList({ defs, catalogue }: { defs: readonly Achievement[]; catalogue: AchievementCatalogue }) {
  const { t, n, locale } = useI18n();
  const uid = useId();
  const { enabled, achievements, unlocked, total } = useAchievements(defs, catalogue);
  const date = new Intl.DateTimeFormat(LOCALE_META[locale].intl, { dateStyle: "medium" });
  const groups = [...new Set(defs.map((d) => d.group))];

  return (
    <section aria-labelledby={`${uid}-title`} className="space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id={`${uid}-title`} className="text-2xl font-semibold text-ink">
          {t("achievements.title")}
        </h2>
        {enabled && <p className="text-sm font-semibold text-ink-2">{t("achievements.count", { unlocked: n(unlocked), total: n(total) })}</p>}
      </div>
      <p className="max-w-2xl text-sm leading-relaxed text-ink-2">{enabled ? t("achievements.lead") : t("achievements.off")}</p>
      {enabled &&
        groups.map((g) => (
          <div key={g}>
            <h3 className="eyebrow mb-3">{t(`achievements.groups.${g}`)}</h3>
            <ul className="grid gap-3 sm:grid-cols-2">
              {achievements
                .filter((a) => a.group === g)
                .map((a) => (
                  <li key={a.id} className={`card flex gap-3 p-4 ${a.unlocked ? "border-good/40" : ""}`}>
                    {a.unlocked ? (
                      <Award size={22} className="mt-0.5 shrink-0 text-good" aria-hidden="true" />
                    ) : (
                      <CircleDashed size={22} className="mt-0.5 shrink-0 text-muted" aria-hidden="true" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-ink">{t(`achievements.titles.${a.id}`)}</p>
                      <p className="mt-0.5 text-sm leading-snug text-ink-2">{t(`achievements.descriptions.${a.id}`)}</p>
                      {a.unlocked ? (
                        <p className="mt-2 text-xs font-semibold text-good">{a.unlockedAt ? t("achievements.unlockedOn", { date: date.format(new Date(a.unlockedAt)) }) : t("achievements.unlocked")}</p>
                      ) : (
                        <div className="mt-2">
                          <p className="flex flex-wrap justify-between gap-x-3 text-xs text-muted">
                            <span>{t("achievements.locked")}</span>
                            <span>{t("achievements.progress", { have: n(a.have), need: n(a.need) })}</span>
                          </p>
                          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-paper-2" aria-hidden="true">
                            <div className="h-full rounded-full bg-gold" style={{ width: `${Math.round((100 * a.have) / a.need)}%` }} />
                          </div>
                        </div>
                      )}
                    </div>
                  </li>
                ))}
            </ul>
          </div>
        ))}
    </section>
  );
}
