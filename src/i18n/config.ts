/**
 * The interface languages the core knows: their metadata here, their shared strings in messages/.
 * Each site chooses the ones it is served in (see `LOCALES`, the default, and `SiteI18nOptions.served`
 * in `@lumenary/core/i18n/server`); the full registry of target languages lives in the main
 * repository's content/registry/languages.json.
 */
export const ALL_LOCALES = ["en", "es", "ar", "hi", "zh-Hans", "sw", "fr", "pt", "bn", "ru", "id"] as const;
export type Locale = (typeof ALL_LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";

/**
 * The six demonstration locales, chosen to exercise the architecture across language families,
 * scripts, writing directions and regions (NOT a claim of global coverage). They are what a site
 * serves unless it lists its own: the root page, the language menu, `negotiateLocale` and
 * `resolveLocale` all default to them.
 */
export const LOCALES = ["en", "es", "ar", "hi", "zh-Hans", "sw"] as const satisfies readonly Locale[];

export interface LocaleMeta {
  tag: Locale;
  name: string;
  nativeName: string;
  dir: "ltr" | "rtl";
  script: string;
  family: string;
  /** Intl locale used for number/date formatting. */
  intl: string;
}

export const LOCALE_META: Record<Locale, LocaleMeta> = {
  en: { tag: "en", name: "English", nativeName: "English", dir: "ltr", script: "Latn", family: "Indo-European · Germanic", intl: "en" },
  es: { tag: "es", name: "Spanish", nativeName: "Español", dir: "ltr", script: "Latn", family: "Indo-European · Romance", intl: "es" },
  ar: { tag: "ar", name: "Arabic", nativeName: "العربية", dir: "rtl", script: "Arab", family: "Afro-Asiatic · Semitic", intl: "ar" },
  hi: { tag: "hi", name: "Hindi", nativeName: "हिन्दी", dir: "ltr", script: "Deva", family: "Indo-European · Indo-Aryan", intl: "hi" },
  "zh-Hans": { tag: "zh-Hans", name: "Chinese (Simplified)", nativeName: "简体中文", dir: "ltr", script: "Hans", family: "Sino-Tibetan · Sinitic", intl: "zh-Hans" },
  sw: { tag: "sw", name: "Swahili", nativeName: "Kiswahili", dir: "ltr", script: "Latn", family: "Niger-Congo · Bantu", intl: "sw" },
  fr: { tag: "fr", name: "French", nativeName: "Français", dir: "ltr", script: "Latn", family: "Indo-European · Romance", intl: "fr" },
  pt: { tag: "pt", name: "Portuguese", nativeName: "Português", dir: "ltr", script: "Latn", family: "Indo-European · Romance", intl: "pt" },
  bn: { tag: "bn", name: "Bengali", nativeName: "বাংলা", dir: "ltr", script: "Beng", family: "Indo-European · Indo-Aryan", intl: "bn" },
  ru: { tag: "ru", name: "Russian", nativeName: "Русский", dir: "ltr", script: "Cyrl", family: "Indo-European · Slavic", intl: "ru" },
  id: { tag: "id", name: "Indonesian", nativeName: "Bahasa Indonesia", dir: "ltr", script: "Latn", family: "Austronesian · Malayo-Polynesian", intl: "id" },
};

/** The state of each locale's interface strings: English is the source; the others are unreviewed machine drafts. */
export const LOCALE_UI_STATUS: Record<Locale, "canonical" | "machine-draft"> = {
  en: "canonical",
  es: "machine-draft",
  ar: "machine-draft",
  hi: "machine-draft",
  "zh-Hans": "machine-draft",
  sw: "machine-draft",
  fr: "machine-draft",
  pt: "machine-draft",
  bn: "machine-draft",
  ru: "machine-draft",
  id: "machine-draft",
};

/** Whether `value` is one of `locales` (by default, any locale the core knows). */
export function isLocale(value: string, locales: readonly string[] = ALL_LOCALES): value is Locale {
  return locales.includes(value) && (ALL_LOCALES as readonly string[]).includes(value);
}

/**
 * Browser language tags that stand for one of the core's locales without sharing its base tag:
 * spoken Arabic varieties (Egyptian, Levantine, Gulf, Maghrebi, …) read Modern Standard Arabic, and
 * `in` is the code Indonesian had before 1989, which some systems still send. Regional variants need
 * no entry: `pt-BR`, `fr-CA` and `bn-IN` match on their base tag.
 */
export const LOCALE_ALIASES: Readonly<Record<string, Locale>> = {
  arz: "ar",
  apc: "ar",
  afb: "ar",
  acm: "ar",
  ary: "ar",
  arq: "ar",
  aeb: "ar",
  ayl: "ar",
  apd: "ar",
  in: "id",
};

/** Whether a Chinese preference asks for Traditional characters (which are never silently converted). */
const TRADITIONAL = /hant|-tw$|-hk$|-mo$/;

/**
 * The best of `locales` (by default the six) for a list of browser preferences (BCP 47 tags): the
 * first preference whose base language, or its alias, the site serves; else English.
 */
export function negotiateLocale(preferences: readonly string[], locales: readonly Locale[] = LOCALES): Locale {
  for (const pref of preferences) {
    const lower = pref.toLowerCase();
    const base = lower.split("-")[0]!;
    if (base === "zh") {
      // Traditional-script preferences fall back rather than silently converting script.
      if (!TRADITIONAL.test(lower) && locales.includes("zh-Hans")) return "zh-Hans";
      continue;
    }
    const tag = LOCALE_ALIASES[base] ?? base;
    const match = locales.find((l) => l.toLowerCase() === tag);
    if (match) return match;
  }
  return DEFAULT_LOCALE;
}

/**
 * A language's name, written in a display locale, from the runtime's CLDR data (Intl.DisplayNames):
 * `languageName("es", "en")` is "Spanish", `languageName("en", "es")` is "inglés". Falls back to the tag.
 */
export function languageName(tag: string, displayLocale: string): string {
  try {
    const intl = isLocale(displayLocale) ? LOCALE_META[displayLocale].intl : displayLocale;
    return new Intl.DisplayNames([intl], { type: "language", fallback: "code" }).of(tag) ?? tag;
  } catch {
    return tag;
  }
}
