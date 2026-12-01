/**
 * The locales a site is served in: the six by default (the umbrella site and Lumenary Scientia), or a
 * site's own list (Lumenary Lingua's eleven), carried by `createI18n`, the routing, the language menu
 * and the root page alike.
 */
import { describe, expect, it } from "vitest";
import vm from "node:vm";
import { ALL_LOCALES, LOCALES, negotiateLocale, type Locale } from "../src/i18n/config";
import { createI18n, resolveLocale } from "../src/i18n/server";
import { createRouting } from "../src/routing";
import { rootLocaleScript, rootLocaleScriptFor } from "../src/site/RootLocalePage";

const ELEVEN = ALL_LOCALES;
const params = (locale: string) => Promise.resolve({ locale });

/** Where the root page's script sends a browser with these preferences and, optionally, a remembered choice. */
function runRootScript(script: string, languages: string[], remembered?: string): string {
  let target = "";
  vm.runInNewContext(script, {
    navigator: { languages, language: languages[0] },
    localStorage: { getItem: () => remembered ?? null },
    location: { replace: (to: string) => (target = to) },
  });
  return target;
}

describe("a site served in the default six", () => {
  const i18n = createI18n();
  const routing = createRouting({ courses: { spanish: "en" } });
  it("lists the six, in order", () => {
    expect(i18n.locales).toEqual(LOCALES);
    expect(routing.locales).toEqual(LOCALES);
  });
  it("404s the other locales", async () => {
    await expect(i18n.resolveLocale(params("sw"))).resolves.toBe("sw");
    await expect(i18n.resolveLocale(params("fr"))).rejects.toThrow();
    await expect(resolveLocale(params("bn"))).rejects.toThrow();
    await expect(resolveLocale(params("en"))).resolves.toBe("en");
    await expect(resolveLocale(params("de"))).rejects.toThrow();
  });
  it("keeps the root page's script for the six", () => {
    expect(rootLocaleScriptFor()).toBe(rootLocaleScript);
    expect(runRootScript(rootLocaleScript, ["pt-BR", "es"])).toBe("/es/");
    expect(runRootScript(rootLocaleScript, ["fr-CA"])).toBe("/en/");
    expect(runRootScript(rootLocaleScript, ["hi-IN"], "fr")).toBe("/hi/");
    expect(runRootScript(rootLocaleScript, ["en"], "ar")).toBe("/ar/");
  });
});

describe("a site served in its own list", () => {
  const i18n = createI18n({ served: ELEVEN });
  const routing = createRouting({ locales: ELEVEN, courses: { spanish: "en", ingles: "es" }, fallbacks: { spanish: "", ingles: "" } });
  it("lists exactly its locales", () => {
    expect(i18n.locales).toEqual(ELEVEN);
    expect(routing.locales).toEqual(ELEVEN);
  });
  it("serves its pages in each of them, and nothing else", async () => {
    for (const l of ELEVEN) await expect(i18n.resolveLocale(params(l))).resolves.toBe(l);
    await expect(i18n.resolveLocale(params("de"))).rejects.toThrow();
    await expect(i18n.resolveLocale(params("pt-BR"))).rejects.toThrow();
  });
  it("routes the new locales like the others", () => {
    expect(routing.href("fr")).toBe("/fr/");
    expect(routing.href("bn", "about")).toBe("/bn/about/");
    expect(routing.href("ru", "spanish/sounds-and-greetings")).toBe("/en/spanish/sounds-and-greetings/");
    expect(routing.href("id", "ingles")).toBe("/es/ingles/");
    expect(routing.switchHref("pt", "ingles/quien-eres/")).toBe("/pt/");
    expect(routing.switchHref("pt", "about/")).toBe("/pt/about/");
  });
  it("requires English", () => {
    expect(() => createI18n({ served: ["es", "fr"] })).toThrow(/English/);
  });
});

describe("the root page's script", () => {
  const sites: (readonly Locale[])[] = [LOCALES, ELEVEN, ["en", "fr", "pt"]];
  const preferences = [
    ["pt-BR"],
    ["pt-PT", "en"],
    ["fr-CA"],
    ["bn-IN"],
    ["bn-BD"],
    ["ru-RU", "en-US"],
    ["id-ID"],
    ["in"],
    ["ms-MY", "es-MX"],
    ["zh-TW", "fr"],
    ["zh-Hans-CN"],
    ["arz", "en"],
    ["de-DE", "sw-KE"],
    ["ja"],
    [],
  ];
  it("picks what negotiateLocale picks, for every site", () => {
    for (const locales of sites) {
      const script = rootLocaleScriptFor(locales);
      for (const prefs of preferences) expect(runRootScript(script, prefs), `${locales.join(",")} ← ${prefs.join(",")}`).toBe(`/${negotiateLocale(prefs, locales)}/`);
    }
  });
  it("honours a remembered choice only among the site's locales", () => {
    expect(runRootScript(rootLocaleScriptFor(ELEVEN), ["en"], "bn")).toBe("/bn/");
    expect(runRootScript(rootLocaleScriptFor(LOCALES), ["en"], "bn")).toBe("/en/");
  });
});
