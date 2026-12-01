import "server-only";
import { notFound } from "next/navigation";
import { isLocale, LOCALE_META, LOCALES, type Locale } from "./config";
import { createMessages, makeT, pickMessages, type Messages as Catalogue, type SiteMessages, type TFunction } from "./dictionary";
import { I18nProvider } from "./client";

/**
 * The `[locale]` route parameter, or a 404 for anything that is not one of `locales` (by default the
 * six). A site served in other locales uses its own `i18n.resolveLocale` (see `createI18n`).
 */
export async function resolveLocale(params: Promise<{ locale: string }>, locales: readonly Locale[] = LOCALES): Promise<Locale> {
  const { locale } = await params;
  if (!isLocale(locale, locales)) notFound();
  return locale;
}

export function formatNumber(locale: Locale, value: number): string {
  return new Intl.NumberFormat(LOCALE_META[locale].intl).format(value);
}

export interface SiteI18nOptions extends SiteMessages {
  /**
   * The locales the site is served in, in the order its language menu lists them (default: the six
   * of `LOCALES`). English must be one of them. Pass the same list to the routing (`RoutingConfig.locales`)
   * so that the language menu offers exactly these.
   */
  served?: readonly Locale[];
}

export interface SiteI18n {
  /** The locales the site is served in: its `[locale]` pages, sitemap and root page use these. */
  locales: readonly Locale[];
  /** The `[locale]` route parameter, or a 404 for a locale the site is not served in. */
  resolveLocale: (params: Promise<{ locale: string }>) => Promise<Locale>;
  /** The full catalogue for a locale: shared strings and the site's own, with English fallback. */
  getMessages: (locale: Locale) => Promise<Catalogue>;
  getT: (locale: Locale) => Promise<TFunction>;
  /** Server component: make extra message namespaces available to the client components inside it. */
  Messages: (props: { locale: Locale; ns: string[]; children: React.ReactNode }) => Promise<React.JSX.Element>;
}

/**
 * A site's message catalogue and the server helpers around it. Call once, in a server-only module:
 *
 *   export const i18n = createI18n({ served: SITE_LOCALES, en, locales: { es: () => import("./messages/es.json"), … } });
 *
 * `served` defaults to the six of `LOCALES`; `locales` holds the loaders of the site's own translations.
 */
export function createI18n({ served = LOCALES, ...site }: SiteI18nOptions = {}): SiteI18n {
  if (!served.includes("en")) throw new Error("createI18n: a site must be served in English, its canonical locale");
  const getMessages = createMessages(site);
  const getT = async (locale: Locale) => makeT(await getMessages(locale));
  async function Messages({ locale, ns, children }: { locale: Locale; ns: string[]; children: React.ReactNode }) {
    const messages = await getMessages(locale);
    return (
      <I18nProvider locale={locale} messages={pickMessages(messages, ns)}>
        {children}
      </I18nProvider>
    );
  }
  return { locales: served, resolveLocale: (params) => resolveLocale(params, served), getMessages, getT, Messages };
}
