/**
 * Lesson blocks and exercise cards a site configures (src/lesson/blocks.tsx, src/exercises/ExerciseCard.tsx):
 * the reasoning-mode badges, which a language course leaves out, and the note inside an optional reflection.
 */
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ALL_LOCALES } from "../src/i18n/config";
import { CORE_MESSAGES, makeT } from "../src/i18n/dictionary";
import { I18nProvider } from "../src/i18n/client";
import { makeBlocks } from "../src/lesson/blocks";
import { makeLessonComponents } from "../src/lesson/components";
import { ExerciseCard } from "../src/exercises/ExerciseCard";
import type { RenderedExercise } from "../src/exercises/types";

const t = makeT(CORE_MESSAGES);
const html = (el: ReactElement) => renderToStaticMarkup(createElement(I18nProvider, { locale: "en", messages: CORE_MESSAGES, children: el }));
const exercise: RenderedExercise = {
  id: "demo-1",
  lesson: "demo",
  lessonTitle: "Demo",
  difficulty: "core",
  mode: "H",
  promptHtml: "<p>Say hello.</p>",
  hintsHtml: ["Hi."],
  solutionHtml: "<p>Hello.</p>",
  type: "text",
  answers: ["hello"],
  feedback: [],
};

describe("the reasoning-mode badges", () => {
  it("show on an exercise card and beside a section's kind by default", () => {
    expect(html(createElement(ExerciseCard, { exercise }))).toContain(">Human</span>");
    expect(html(createElement(ExerciseCard, { exercise }))).toContain('data-mode="H"');
    const { Section } = makeBlocks(t);
    const section = html(createElement(Section, { id: "e", kind: "examples", title: "Examples" }));
    expect(section).toContain('aria-label="Human"');
    expect(section).toContain('data-mode="H"');
  });

  it("are left out with modes off, on cards, sections and the lesson's <Exercises/>", () => {
    const card = html(createElement(ExerciseCard, { exercise, modes: false }));
    expect(card).not.toContain("Human");
    expect(card).not.toContain("data-mode");
    expect(card).toContain("Say hello.");
    const { Section } = makeBlocks(t, { modes: false });
    const section = html(createElement(Section, { id: "e", kind: "examples", title: "Examples" }));
    expect(section).not.toContain("Human");
    expect(section).not.toContain("data-mode");
    expect(section).toContain("Examples");
    const { Exercises } = makeLessonComponents({ t, exercises: [exercise], cats: false, modes: false });
    const list = html(createElement(Exercises!, {}));
    expect(list).toContain("Say hello.");
    expect(list).not.toContain("Human");
  });
});

describe("the note inside an optional reflection", () => {
  const note = (options?: Parameters<typeof makeBlocks>[1]) => html(createElement(makeBlocks(t, options).Reflection, {}, "A thought."));

  it("says by default that the reflection is not part of the lesson", () => {
    expect(note()).toContain("It is not part of the lesson and you are welcome to skip it.");
    expect(note()).not.toContain("mathematics");
    expect(html(createElement(makeLessonComponents({ t, cats: false }).Reflection!, {}, "A thought."))).toContain("not part of the lesson");
  });

  it("keeps Lumenary Math's wording, and any key a site names", () => {
    expect(note({ reflectionNote: "blocks.reflectionNote" })).toContain("It is not part of the mathematics");
    expect(html(createElement(makeLessonComponents({ t, reflectionNote: "blocks.reflectionNote" }).Reflection!, {}, "A thought."))).toContain("mathematics");
  });

  it("is translated in every locale, and differs from the mathematics wording", () => {
    for (const locale of ALL_LOCALES) {
      const blocks = (JSON.parse(fs.readFileSync(path.join(import.meta.dirname, "../src/i18n/messages", `${locale}.json`), "utf8")) as { blocks: Record<string, string> }).blocks;
      expect(blocks.reflectionNoteLesson, locale).toBeTruthy();
      expect(blocks.reflectionNoteLesson, locale).not.toBe(blocks.reflectionNote);
    }
  });
});
