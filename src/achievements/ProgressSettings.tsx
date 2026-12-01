"use client";

import { Download, ShieldCheck, Trash2, Upload } from "lucide-react";
import { useId, useRef } from "react";
import { useI18n } from "../i18n/client";
import { clearAll, replaceAll, setEnabled, useProgress, type ProgressStore } from "../progress";

/**
 * The switch for progress tracking (off by default), with downloading, importing and deleting what is
 * saved. Everything stays in this browser. Messages: `progress.*`.
 */
export function ProgressSettings() {
  const { t } = useI18n();
  const uid = useId();
  const { enabled, store } = useProgress();
  const file = useRef<HTMLInputElement>(null);

  const download = () => {
    const blob = new Blob([JSON.stringify(store, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "lumenary-progress.json";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="space-y-4">
      <div className="card flex flex-wrap items-center gap-4 p-5">
        <ShieldCheck size={22} className={enabled ? "text-good" : "text-muted"} aria-hidden="true" />
        <label htmlFor={`${uid}-on`} className="flex flex-1 cursor-pointer items-center gap-3 font-semibold text-ink">
          <input id={`${uid}-on`} type="checkbox" className="h-5 w-5 shrink-0 accent-[var(--good)]" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} aria-describedby={`${uid}-state`} />
          {t("progress.enable")}
        </label>
        <p id={`${uid}-state`} className="w-full text-sm text-ink-2">
          {enabled ? t("progress.enabled") : t("progress.disabled")}
        </p>
      </div>
      {enabled && (
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-ghost btn-sm" onClick={download}>
            <Download size={14} aria-hidden="true" /> {t("progress.export")}
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => file.current?.click()}>
            <Upload size={14} aria-hidden="true" /> {t("progress.import")}
          </button>
          <input
            ref={file}
            type="file"
            accept="application/json"
            className="hidden"
            tabIndex={-1}
            aria-hidden="true"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              try {
                replaceAll(JSON.parse(await f.text()) as ProgressStore);
              } catch {}
              e.target.value = "";
            }}
          />
          <button
            type="button"
            className="btn btn-ghost btn-sm text-bad"
            onClick={() => {
              if (window.confirm(t("progress.clearConfirm"))) clearAll();
            }}
          >
            <Trash2 size={14} aria-hidden="true" /> {t("progress.clear")}
          </button>
        </div>
      )}
      <p className="text-sm text-muted">{t("progress.noRankings")}</p>
    </div>
  );
}
