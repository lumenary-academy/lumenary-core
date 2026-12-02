/** Answer parsing shared by the browser and the test-suite. */

const DIGIT_SETS = ["٠١٢٣٤٥٦٧٨٩", "۰۱۲۳۴۵۶۷۸۹", "०१२३४५६७८९", "০১২৩৪৫৬৭৮৯", "０１２３４５６７８９"];

/** Convert regional digits (Arabic-Indic, Persian, Devanagari, Bengali, full-width) to ASCII. */
export function normalizeDigits(text: string): string {
  let out = text;
  for (const set of DIGIT_SETS) {
    for (let d = 0; d < 10; d++) out = out.replaceAll(set[d], String(d));
  }
  return out;
}

/** Parse an integer answer; accepts −, ‒, – and regional numerals. Returns null if unreadable. */
export function parseInteger(input: string): number | null {
  const s = normalizeDigits(input).replace(/[−‒–—﹣－]/g, "-").replace(/\s+/g, "");
  if (!/^[+-]?\d+$/.test(s)) return null;
  const n = Number(s);
  return Number.isSafeInteger(n) ? n : null;
}

/** Canonical form of one set element as typed by a learner. */
export function normalizeElement(el: string): string {
  return normalizeDigits(el)
    .trim()
    .replace(/^["'“”‘’]+|["'“”‘’]+$/g, "")
    .replace(/[−‒–—]/g, "-")
    .replace(/\s+/g, " ")
    .toLowerCase();
}

/**
 * Parse a set like "{1, 2, 3}", "1,2,3", "{}", "∅". Order and repetition are
 * ignored — exactly as for sets. Returns null if braces are unbalanced.
 */
export function parseSet(input: string): Set<string> | null {
  let s = input.trim();
  if (s === "∅" || s === "{}" || s === "｛｝") return new Set();
  s = s.replace(/[｛]/g, "{").replace(/[｝]/g, "}").replace(/[،、，;]/g, ",");
  const open = s.startsWith("{");
  const close = s.endsWith("}");
  if (open !== close) return null;
  if (open) s = s.slice(1, -1);
  if (s.includes("{") || s.includes("}")) return null;
  const parts = s
    .split(",")
    .map(normalizeElement)
    .filter((p) => p.length > 0);
  return new Set(parts);
}

export function setsEqual(a: Set<string>, b: Set<string>): boolean {
  if (a.size !== b.size) return false;
  for (const x of a) if (!b.has(x)) return false;
  return true;
}

/** Stable printable key for a set answer (sorted), used to match feedback rules. */
export function setKey(s: Set<string>): string {
  return [...s].sort().join(",");
}

/**
 * Canonical form of a typed phrase: case, spacing, quotes and the punctuation that ends a sentence
 * don't count; accents and inner punctuation do. The end punctuation is that of every keyboard the
 * courses are typed on: . ! ? … , the full-width 。 ． ？ ！ of Chinese and Japanese keyboards, Arabic ؟
 * and Urdu ۔, and the Devanagari danda । and double danda ॥. (¿ and ¡ open a sentence.) It is applied
 * alike to the learner's answer and to the accepted ones.
 */
export function normalizeText(input: string): string {
  return input
    .normalize("NFC")
    .replace(/[’‘`´]/g, "'")
    .replace(/[“”«»]/g, '"')
    .trim()
    .replace(/^[¿¡"'\s]+|[.!?…"'\s。．？！؟۔।॥]+$/g, "")
    .replace(/\s+([,;:])/g, "$1")
    .replace(/\s+/g, " ")
    .toLocaleLowerCase();
}

/**
 * Punctuation that Chinese, Japanese, Arabic and Hindi keyboards type in place of the ASCII marks, with
 * the space their full-width or spaced forms already show.
 */
const KEYBOARD_MARKS: Record<string, string> = {
  "，": ", ",
  "；": "; ",
  "：": ": ",
  "。": ". ",
  "．": ". ",
  "？": "? ",
  "！": "! ",
  "،": ", ",
  "؛": "; ",
  "؟": "? ",
  "۔": ". ",
  "।": ". ",
  "॥": ". ",
};

/**
 * A learner's typed phrase as an ASCII keyboard would have typed it: the punctuation above, and the
 * rest of the full-width forms (letters, digits, brackets, quotes; U+FF01–FF5E) and the ideographic
 * space, by NFKC. It is a second reading of the learner's input only: the accepted answers are never
 * folded, so a phrase in Chinese or Arabic keeps its own punctuation (`checkText`).
 */
export function foldKeyboard(input: string): string {
  return foldings(input)[0]!;
}

const MARKS = /[，；：。．？！،؛؟۔।॥]/g;

/**
 * Every way of folding a phrase to an ASCII keyboard's. A full-width mark shows its own space, so the
 * learner may have meant one after it or not: "Yes，I am" is "Yes, I am", but "1，000" is "1,000" and
 * "8 p。m。" is "8 p.m.". The first way gives each mark its space (`foldKeyboard`); with up to six marks
 * each has both readings, and with more, all marks are read with a space or all without.
 */
function foldings(input: string): string[] {
  const n = input.match(MARKS)?.length ?? 0;
  const ways = n <= 6 ? 1 << n : 2;
  const out: string[] = [];
  for (let w = 0; w < ways; w++) {
    let i = 0;
    const folded = input.replace(MARKS, (c) => {
      const tight = n <= 6 ? (w >> i++) & 1 : w;
      return tight ? KEYBOARD_MARKS[c]!.trimEnd() : KEYBOARD_MARKS[c]!;
    });
    out.push(folded.replace(/[！-～　]/g, (c) => c.normalize("NFKC")));
  }
  return out;
}

/** The learner's phrase as typed, and folded to an ASCII keyboard's in each way (`foldings`), normalised; empty readings dropped. */
function readings(input: string): string[] {
  return [...new Set([input, ...foldings(input)].map(normalizeText))].filter(Boolean);
}

/** The phrase without its accents (ñ and ü included), to tell a learner the accents are the only slip. */
export function stripAccents(input: string): string {
  return input.normalize("NFD").replace(/\p{M}/gu, "").normalize("NFC");
}

/**
 * "right", "accents" (right but for accents) or "wrong". The learner's phrase is right if it matches an
 * accepted answer as typed, or as an ASCII keyboard would have typed it (`foldKeyboard`).
 */
export function checkText(input: string, answers: readonly string[]): "right" | "accents" | "wrong" {
  const got = readings(input);
  if (got.length === 0) return "wrong";
  const wanted = answers.map(normalizeText);
  if (got.some((g) => wanted.includes(g))) return "right";
  const bare = wanted.map(stripAccents);
  return got.some((g) => bare.includes(stripAccents(g))) ? "accents" : "wrong";
}

/** Whether a typed phrase is a given one (a feedback rule's `match`), read as `checkText` reads it. */
export function matchesText(input: string, phrase: string): boolean {
  const want = normalizeText(phrase);
  return want !== "" && readings(input).includes(want);
}
