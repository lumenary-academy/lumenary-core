import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { ALL_LOCALES, LOCALES, LOCALE_META, LOCALE_UI_STATUS, isLocale, languageName, negotiateLocale } from "../src/i18n/config";
import { combine, createMessages, deepMerge, getMessages, makeT, pickMessages, translate, type Messages } from "../src/i18n/dictionary";

type Tree = { [k: string]: string | Tree };
const catalogue = (l: string) => JSON.parse(fs.readFileSync(path.join(import.meta.dirname, "../src/i18n/messages", `${l}.json`), "utf8")) as Tree;

function flatten(tree: Tree, prefix = ""): Map<string, string> {
  const out = new Map<string, string>();
  for (const [k, v] of Object.entries(tree)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (typeof v === "string") out.set(key, v);
    else for (const [kk, vv] of flatten(v, key)) out.set(kk, vv);
  }
  return out;
}
const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
const en = flatten(catalogue("en"));

describe("the shared message catalogues", () => {
  it("English has only string leaves (no arrays)", () => {
    const walk = (t: unknown): void => {
      expect(Array.isArray(t)).toBe(false);
      if (t && typeof t === "object") Object.values(t).forEach(walk);
    };
    walk(catalogue("en"));
  });
  it("exist for every locale the core knows, and only for those", () => {
    const files = fs.readdirSync(path.join(import.meta.dirname, "../src/i18n/messages")).map((f) => f.replace(/\.json$/, ""));
    expect(files.sort()).toEqual([...ALL_LOCALES].sort());
  });
  for (const locale of ALL_LOCALES.filter((l) => l !== "en")) {
    describe(locale, () => {
      const flat = flatten(catalogue(locale));
      it("has exactly the keys English has", () => {
        expect([...flat.keys()].filter((k) => !en.has(k)), "orphan keys").toEqual([]);
        expect([...en.keys()].filter((k) => !flat.has(k)), "missing keys").toEqual([]);
      });
      it("keeps the same {placeholders}", () => {
        for (const [k, v] of flat) expect(placeholders(v), `${locale}: ${k}`).toEqual(placeholders(en.get(k)!));
      });
      it("translates every string longer than a few words", () => {
        for (const [k, v] of flat) if (en.get(k)!.split(" ").length > 3) expect(v, `${locale}: ${k}`).not.toBe(en.get(k));
      });
    });
  }
});

describe("the locales", () => {
  it("keeps the six demonstration locales as the default, unchanged", () => {
    expect(LOCALES).toEqual(["en", "es", "ar", "hi", "zh-Hans", "sw"]);
    expect(ALL_LOCALES.slice(0, 6)).toEqual([...LOCALES]);
  });
  it("knows five more, with their metadata", () => {
    expect(ALL_LOCALES.slice(6)).toEqual(["fr", "pt", "bn", "ru", "id"]);
    const meta = (l: (typeof ALL_LOCALES)[number]) => {
      const { nativeName, dir, script, intl } = LOCALE_META[l];
      return [nativeName, dir, script, intl];
    };
    expect(meta("fr")).toEqual(["Français", "ltr", "Latn", "fr"]);
    expect(meta("pt")).toEqual(["Português", "ltr", "Latn", "pt"]);
    expect(meta("bn")).toEqual(["বাংলা", "ltr", "Beng", "bn"]);
    expect(meta("ru")).toEqual(["Русский", "ltr", "Cyrl", "ru"]);
    expect(meta("id")).toEqual(["Bahasa Indonesia", "ltr", "Latn", "id"]);
    for (const l of ALL_LOCALES) {
      expect(LOCALE_META[l].tag).toBe(l);
      expect(LOCALE_META[l].family).toMatch(/^[A-Z][\w-]+ · [A-Z][\w-]+$/);
      // Each Intl tag is one the runtime formats with, in the locale's own script.
      expect(Intl.NumberFormat.supportedLocalesOf([LOCALE_META[l].intl])).toEqual([LOCALE_META[l].intl]);
      expect(new Intl.Locale(LOCALE_META[l].intl).maximize().script).toBe(LOCALE_META[l].script);
    }
  });
  it("tells a site's locales from the core's", () => {
    expect(isLocale("fr")).toBe(true);
    expect(isLocale("fr", LOCALES)).toBe(false);
    expect(isLocale("sw", LOCALES)).toBe(true);
    expect(isLocale("de")).toBe(false);
    expect(isLocale("de", ["de"])).toBe(false);
  });
});

describe("locale negotiation", () => {
  const all = ALL_LOCALES;
  it("matches base languages and falls back to English", () => {
    expect(negotiateLocale(["es-MX", "en"])).toBe("es");
    expect(negotiateLocale(["fr-FR"])).toBe("en");
    expect(negotiateLocale(["sw-KE"])).toBe("sw");
    expect(negotiateLocale(["zh-CN"])).toBe("zh-Hans");
  });
  it("sends Arabic varieties to Modern Standard Arabic", () => {
    expect(negotiateLocale(["arz"])).toBe("ar");
    expect(negotiateLocale(["ar-EG"])).toBe("ar");
  });
  it("does not silently convert Traditional Chinese preferences to Simplified", () => {
    expect(negotiateLocale(["zh-TW"])).toBe("en");
    expect(negotiateLocale(["zh-Hant-HK", "zh-Hans"])).toBe("zh-Hans");
  });
  it("offers only the six by default", () => {
    for (const pref of ["fr-FR", "pt-BR", "bn-IN", "ru", "id-ID", "in"]) expect(negotiateLocale([pref])).toBe("en");
    expect(negotiateLocale(["fr-CA", "es-419"])).toBe("es");
  });
  it("maps regional preferences to a site's locales", () => {
    expect(negotiateLocale(["pt-BR"], all)).toBe("pt");
    expect(negotiateLocale(["pt-PT"], all)).toBe("pt");
    expect(negotiateLocale(["pt-AO", "en"], all)).toBe("pt");
    expect(negotiateLocale(["fr-CA"], all)).toBe("fr");
    expect(negotiateLocale(["fr-BE", "nl"], all)).toBe("fr");
    expect(negotiateLocale(["bn-IN"], all)).toBe("bn");
    expect(negotiateLocale(["bn-BD"], all)).toBe("bn");
    expect(negotiateLocale(["ru-RU"], all)).toBe("ru");
    expect(negotiateLocale(["id-ID"], all)).toBe("id");
    // Indonesian's code before 1989, still sent by some systems.
    expect(negotiateLocale(["in-ID"], all)).toBe("id");
    // Related languages are not silently swapped: Malay is not Indonesian, Galician not Portuguese.
    expect(negotiateLocale(["ms-MY", "gl"], all)).toBe("en");
    expect(negotiateLocale(["de-DE", "ru"], all)).toBe("ru");
  });
  it("skips a preference the site does not serve", () => {
    expect(negotiateLocale(["zh-CN", "fr"], ["en", "fr"])).toBe("fr");
    expect(negotiateLocale(["arz", "es"], ["en", "es"])).toBe("es");
  });
  it("marks Arabic right-to-left and every non-English interface a machine draft", () => {
    expect(ALL_LOCALES.filter((l) => LOCALE_META[l].dir === "rtl")).toEqual(["ar"]);
    expect(ALL_LOCALES.filter((l) => LOCALE_UI_STATUS[l] === "canonical")).toEqual(["en"]);
    expect(ALL_LOCALES.filter((l) => LOCALE_UI_STATUS[l] !== "machine-draft")).toEqual(["en"]);
  });
  it("names languages in each locale from CLDR", () => {
    expect(languageName("es", "en")).toBe("Spanish");
    expect(languageName("en", "es")).toBe("inglés");
    expect(languageName("es", "zh-Hans")).toBe("西班牙语");
    expect(languageName("en", "fr")).toBe("anglais");
    expect(languageName("es", "pt")).toBe("espanhol");
    expect(languageName("bn", "bn")).toBe("বাংলা");
    expect(languageName("en", "ru")).toBe("английский");
    expect(languageName("en", "id")).toBe("Inggris");
  });
});

describe("message lookup", () => {
  const messages: Messages = { a: { b: "Hello {name}, {name}", c: "x" } };
  it("interpolates and falls back to the key", () => {
    expect(translate(messages, "a.b", { name: "Ada" })).toBe("Hello Ada, Ada");
    expect(translate(messages, "a.missing")).toBe("a.missing");
    expect(makeT(messages)("a.c")).toBe("x");
  });
  it("merges a locale onto English key by key, dropping orphans", () => {
    expect(deepMerge({ a: { b: "B", c: "C" } }, { a: { b: "β", z: "orphan" } })).toEqual({ a: { b: "β", c: "C" } });
    expect(combine({ a: { b: "B" } }, { a: { c: "C" }, d: "D" })).toEqual({ a: { b: "B", c: "C" }, d: "D" });
  });
  it("picks namespaces and sub-namespaces", () => {
    expect(pickMessages({ a: { x: "1", y: "2" }, b: "3" }, ["a.x", "b", "none"])).toEqual({ a: { x: "1" }, b: "3" });
  });
});

describe("a site's catalogue", () => {
  const getSiteMessages = createMessages({
    en: { site: { hello: "Hello" }, nav: { courses: "Courses" } },
    locales: { es: async () => ({ default: { site: { hello: "Hola" } } }) },
  });
  it("adds the site's strings to the shared ones, with English fallback", async () => {
    const es = makeT(await getSiteMessages("es"));
    expect(es("site.hello")).toBe("Hola");
    expect(es("nav.courses")).toBe("Courses");
    expect(es("nav.home")).toBe("Inicio");
    const sw = makeT(await getSiteMessages("sw"));
    expect(sw("site.hello")).toBe("Hello");
    expect(sw("theme.label")).toBe(makeT(await getMessages("sw"))("theme.label"));
  });
  it("loads the shared strings of the new locales", async () => {
    for (const l of ["fr", "pt", "bn", "ru", "id"] as const) {
      const t = makeT(await getSiteMessages(l));
      expect(t("language.draftNote"), l).toBe(catalogue(l).language && (catalogue(l).language as Tree).draftNote);
      expect(t("site.hello")).toBe("Hello");
    }
  });
});
