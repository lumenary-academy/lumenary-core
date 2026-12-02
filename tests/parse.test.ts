import { describe, expect, it } from "vitest";
import { checkText, foldKeyboard, matchesText, normalizeDigits, normalizeText, parseInteger, parseSet, setsEqual } from "../src/exercises/parse";

describe("integer answers", () => {
  it("accepts ASCII and Unicode minus signs", () => {
    expect(parseInteger("-4")).toBe(-4);
    expect(parseInteger("−4")).toBe(-4);
    expect(parseInteger(" +12 ")).toBe(12);
  });
  it("accepts regional numerals", () => {
    expect(normalizeDigits("٣٤")).toBe("34");
    expect(parseInteger("−١٢")).toBe(-12);
    expect(parseInteger("२५")).toBe(25);
    expect(parseInteger("۷")).toBe(7);
  });
  it("rejects non-integers", () => {
    expect(parseInteger("3.5")).toBeNull();
    expect(parseInteger("three")).toBeNull();
    expect(parseInteger("")).toBeNull();
  });
});

describe("set answers", () => {
  it("ignores order, repetition, case and quotes", () => {
    expect(setsEqual(parseSet("{3, 1, 2, 1}")!, new Set(["1", "2", "3"]))).toBe(true);
    expect(setsEqual(parseSet("{'Apple', strawberry}")!, new Set(["apple", "strawberry"]))).toBe(true);
    expect(setsEqual(parseSet("1,2")!, new Set(["1", "2"]))).toBe(true);
  });
  it("reads the empty set", () => {
    expect(parseSet("{}")!.size).toBe(0);
    expect(parseSet("∅")!.size).toBe(0);
  });
  it("accepts Arabic and CJK separators", () => {
    expect(setsEqual(parseSet("{١، ٢}")!, new Set(["1", "2"]))).toBe(true);
    expect(setsEqual(parseSet("｛1，2｝")!, new Set(["1", "2"]))).toBe(true);
  });
  it("rejects unbalanced or nested braces", () => {
    expect(parseSet("{1, 2")).toBeNull();
    expect(parseSet("{{1}, 2}")).toBeNull();
  });
});

describe("text answers", () => {
  it("ignore case, spacing and the punctuation around a sentence", () => {
    expect(normalizeText("  ¿Cómo  estás ?  ")).toBe("cómo estás");
    expect(checkText("¡HOLA!", ["hola"])).toBe("right");
    expect(checkText("I don’t know", ["I don't know"])).toBe("right");
  });
  it("tell a learner when only the accents differ", () => {
    expect(checkText("como estas", ["cómo estás"])).toBe("accents");
    expect(checkText("nino", ["niño"])).toBe("accents");
    expect(checkText("adios amigo", ["hola"])).toBe("wrong");
    expect(checkText("   ", ["hola"])).toBe("wrong");
  });

  describe("typed on Chinese, Japanese, Arabic and Hindi keyboards", () => {
    // Every end mark a keyboard the courses are typed on puts after a sentence.
    const ends = [".", "!", "?", "…", "。", "．", "？", "！", "؟", "۔", "।", "॥"];

    it("ignore every keyboard's end punctuation, alone, repeated or after a space", () => {
      for (const end of ends) {
        expect(normalizeText(`I am a student${end}`), end).toBe("i am a student");
        expect(normalizeText(`I am a student ${end}${end}`), end).toBe("i am a student");
        expect(checkText(`I am a student${end}`, ["I am a student."]), end).toBe("right");
        expect(checkText(`Are you a student${end}`, ["Are you a student?"]), end).toBe("right");
      }
      expect(checkText("Really?!", ["Really"])).toBe("right");
      expect(checkText("Really？！", ["Really"])).toBe("right");
    });

    it("accept the cases the courses met: 我是学生。 and English ended with ؟ or ।", () => {
      expect(checkText("我是学生。", ["我是学生"])).toBe("right");
      expect(checkText("我是学生", ["我是学生。"])).toBe("right");
      expect(checkText("Where is the station؟", ["Where is the station?"])).toBe("right");
      expect(checkText("I am a student।", ["I am a student."])).toBe("right");
    });

    it("strip end punctuation from an answer in Chinese, Arabic or Hindi too, keeping its letters", () => {
      expect(normalizeText("你是学生吗？")).toBe("你是学生吗");
      expect(normalizeText("هل أنت طالب؟")).toBe("هل أنت طالب");
      expect(normalizeText("मैं छात्र हूँ।")).toBe("मैं छात्र हूँ");
      expect(checkText("मैं छात्र हूँ", ["मैं छात्र हूँ।"])).toBe("right");
      // The nukta is a letter of its own: ग़लत is not गलत.
      expect(checkText("गलत", ["ग़लत"])).toBe("accents");
      expect(checkText("ग़लत।", ["ग़लत"])).toBe("right");
    });

    it("read full-width letters, digits and spaces as ASCII ones", () => {
      expect(foldKeyboard("ＩａｍＡｎｎａ　１２")).toBe("IamAnna 12");
      expect(checkText("Ｉ　ａｍ　ａ　ｓｔｕｄｅｎｔ。", ["I am a student."])).toBe("right");
      expect(checkText("Room　２０４", ["Room 204"])).toBe("right");
      // JavaScript's \s already counts the ideographic space as a space.
      expect(normalizeText("I　am　here")).toBe("i am here");
    });

    it("read a Chinese or Arabic keyboard's commas, colons, apostrophes and quotes inside an English answer", () => {
      expect(checkText("Yes，I am。", ["Yes, I am."])).toBe("right");
      expect(checkText("Yes， I am", ["Yes, I am."])).toBe("right");
      expect(checkText("Yes، I am", ["Yes, I am."])).toBe("right");
      expect(checkText("Dear Sir：thank you", ["Dear Sir: thank you"])).toBe("right");
      expect(checkText("I’m here", ["I'm here"])).toBe("right");
      expect(checkText("I＇m here", ["I'm here"])).toBe("right");
      expect(checkText("He said “no”", ['He said "no"'])).toBe("right");
      expect(checkText("Hi（there）", ["Hi(there)"])).toBe("right");
    });

    it("read a full-width mark with its space or without: inside a number or an abbreviation it has none", () => {
      expect(checkText("It is 1，000 years old", ["It is 1,000 years old"])).toBe("right");
      expect(checkText("Ｉｔ　ｉｓ　１，０００　ｙｅａｒｓ　ｏｌｄ", ["It is 1,000 years old"])).toBe("right");
      expect(checkText("at 8 p。m。 last night", ["at 8 p.m. last night"])).toBe("right");
      expect(checkText("ａｔ　８　ｐ．ｍ．　ｌａｓｔ　ｎｉｇｈｔ", ["at 8 p.m. last night"])).toBe("right");
      expect(checkText("It starts at 3：30", ["It starts at 3:30"])).toBe("right");
      // both readings in one answer
      expect(checkText("Yes，it is 1，000。", ["Yes, it is 1,000."])).toBe("right");
      // still strict: a comma where none belongs, or none where one does
      expect(checkText("It is 1，000 years old", ["It is 1000 years old"])).toBe("wrong");
      expect(checkText("Yes I am。", ["Yes, I am."])).toBe("wrong");
      // seven marks or more: all with their space, or all without
      expect(checkText("a，b，c，d，e，f，g，h", ["a, b, c, d, e, f, g, h"])).toBe("right");
      expect(checkText("1，2，3，4，5，6，7，8", ["1,2,3,4,5,6,7,8"])).toBe("right");
      expect(foldKeyboard("1，000")).toBe("1, 000");
    });

    it("never fold the accepted answers: Chinese and Arabic answers keep their own punctuation", () => {
      expect(checkText("你好，我是学生。", ["你好，我是学生。"])).toBe("right");
      expect(checkText("你好，我是学生", ["你好，我是学生。"])).toBe("right");
      expect(checkText("你好,我是学生", ["你好，我是学生。"])).toBe("wrong");
      expect(checkText("نعم، أنا طالب", ["نعم، أنا طالب"])).toBe("right");
      expect(checkText("نعم, أنا طالب", ["نعم، أنا طالب"])).toBe("wrong");
      // Nothing but NFC touches the rest of the answer: Spanish ordinals, superscripts and ligatures stay as they are.
      expect(normalizeText("el 1.º de mayo")).toBe("el 1.º de mayo");
      expect(checkText("el 1.º de mayo", ["el 1.º de mayo"])).toBe("right");
      expect(checkText("el 1.o de mayo", ["el 1.º de mayo"])).toBe("wrong");
      expect(normalizeText("m²")).toBe("m²");
    });

    it("keep accents, inner punctuation and the rest strict", () => {
      expect(checkText("como estas？", ["¿Cómo estás?"])).toBe("accents");
      expect(checkText("I am a student。", ["I'm a student."])).toBe("wrong");
      expect(checkText("Yes I am", ["Yes, I am."])).toBe("wrong");
      expect(checkText("。", ["hola"])).toBe("wrong");
      expect(checkText("？！", ["hola"])).toBe("wrong");
      expect(checkText("　", ["hola"])).toBe("wrong");
    });

    it("match feedback rules the same way", () => {
      expect(matchesText("hasta luego。", "Hasta luego")).toBe(true);
      expect(matchesText("Ｈａｓｔａ ｌｕｅｇｏ", "hasta luego")).toBe(true);
      expect(matchesText("Yes，I am", "Yes, I am")).toBe(true);
      expect(matchesText("hasta mañana", "hasta luego")).toBe(false);
      expect(matchesText("。", "")).toBe(false);
    });
  });
});
