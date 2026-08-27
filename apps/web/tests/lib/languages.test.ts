import { getLanguageByCode, LANGUAGES } from "@/lib/languages";

describe("getLanguageByCode", () => {
  it("returns correct language item for a valid lowercase language code", () => {
    const resultEn = getLanguageByCode("en");
    expect(resultEn).toEqual({
      code: "en",
      name: "English",
      nativeName: "English",
      flag: "🇬🇧",
    });

    const resultFa = getLanguageByCode("fa");
    expect(resultFa).toEqual(LANGUAGES[0]);
  });

  it("handles case insensitivity for valid language codes", () => {
    expect(getLanguageByCode("EN")).toEqual(getLanguageByCode("en"));
    expect(getLanguageByCode("Fa")).toEqual(getLanguageByCode("fa"));
    expect(getLanguageByCode("eS")).toEqual(getLanguageByCode("es"));
  });

  it("returns default language (LANGUAGES[0]) for unknown language code", () => {
    const result = getLanguageByCode("nonexistent_code");
    expect(result).toEqual(LANGUAGES[0]);
  });

  it("returns default language (LANGUAGES[0]) for null, undefined, or empty string input", () => {
    expect(getLanguageByCode(null)).toEqual(LANGUAGES[0]);
    expect(getLanguageByCode(undefined)).toEqual(LANGUAGES[0]);
    expect(getLanguageByCode("")).toEqual(LANGUAGES[0]);
  });
});
