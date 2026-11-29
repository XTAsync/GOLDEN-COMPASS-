import { describe, expect, it } from "vitest";
import { dictionaries } from "./dictionary";
import { isLocale, t, type TranslationKey } from "./index";

describe("i18n dictionaries", () => {
  it("en and sw have identical keys", () => {
    expect(Object.keys(dictionaries.sw).sort()).toEqual(Object.keys(dictionaries.en).sort());
  });

  it("has no empty translations", () => {
    for (const locale of ["en", "sw"] as const) {
      for (const [k, v] of Object.entries(dictionaries[locale])) {
        expect(v.trim().length, `${locale}:${k}`).toBeGreaterThan(0);
      }
    }
  });
});

describe("t()", () => {
  it("returns per-locale text and defaults to English", () => {
    expect(t("nav.wallet")).toBe("Wallet");
    expect(t("nav.wallet", "sw")).toBe("Pochi");
  });

  it("falls back to the key for unknown keys", () => {
    expect(t("nope.missing" as TranslationKey, "sw")).toBe("nope.missing");
  });

  it("interpolates params", () => {
    const dict = dictionaries.en as Record<string, string>;
    dict["test.hi"] = "Hi {name}, {n}";
    expect(t("test.hi" as TranslationKey, "en", { name: "Amani", n: 2 })).toBe("Hi Amani, 2");
    delete dict["test.hi"];
  });

  it("validates locales", () => {
    expect(isLocale("sw")).toBe(true);
    expect(isLocale("fr")).toBe(false);
  });
});
