import { LOCALES, LOCALE_ALIASES, LOCALE_META, type Locale } from "../i18n/config";

/**
 * The script behind a static root for a site served in `locales` (by default the six): a remembered
 * choice, else the browser's preferences, else English. It mirrors `negotiateLocale` in
 * `@lumenary/core/i18n`, with the same aliases.
 */
export function rootLocaleScriptFor(locales: readonly Locale[] = LOCALES): string {
  return `(function(){
var L=${JSON.stringify(locales)};var A=${JSON.stringify(LOCALE_ALIASES)};var pick="en";
try{var s=localStorage.getItem("lumenary:locale");if(s&&L.indexOf(s)>=0){location.replace("/"+s+"/");return}}catch(e){}
var prefs=navigator.languages||[navigator.language||"en"];
for(var i=0;i<prefs.length;i++){var p=(prefs[i]||"").toLowerCase();var b=p.split("-")[0];
if(b==="zh"){if(/hant|-tw$|-hk$|-mo$/.test(p)||L.indexOf("zh-Hans")<0)continue;pick="zh-Hans";break}
var t=Object.prototype.hasOwnProperty.call(A,b)?A[b]:b;
var m=L.filter(function(l){return l.toLowerCase()===t})[0];if(m){pick=m;break}}
location.replace("/"+pick+"/");})();`;
}

/** The root script for a site served in the six default locales. */
export const rootLocaleScript = rootLocaleScriptFor(LOCALES);

/**
 * The page at `/`, which picks a language among `locales` (the site's, by default the six): a
 * remembered choice, else the browser's preferences, else English. Without JavaScript the meta refresh
 * and the visible list still work.
 */
export function RootLocalePage({
  title = "Lumenary Academy",
  tagline = "All the sciences. Many languages. Every nation.",
  locales = LOCALES,
}: {
  title?: string;
  tagline?: string;
  locales?: readonly Locale[];
}) {
  return (
    <>
      <meta httpEquiv="refresh" content="2;url=/en/" />
      <script dangerouslySetInnerHTML={{ __html: rootLocaleScriptFor(locales) }} />
      <main style={{ fontFamily: "system-ui, sans-serif", maxWidth: 560, margin: "15vh auto", padding: 16, textAlign: "center" }}>
        <h1 style={{ fontWeight: 600 }}>{title}</h1>
        <p>{tagline}</p>
        <ul style={{ listStyle: "none", padding: 0, display: "flex", flexWrap: "wrap", gap: 12, justifyContent: "center" }}>
          {locales.map((l) => (
            <li key={l}>
              <a href={`/${l}/`} lang={l} hrefLang={l}>
                {LOCALE_META[l].nativeName}
              </a>
            </li>
          ))}
        </ul>
      </main>
    </>
  );
}
