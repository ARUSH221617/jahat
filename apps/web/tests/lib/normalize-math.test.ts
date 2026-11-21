import { normalizeMathDigits } from "@/lib/markdown/normalize-math";

describe("normalizeMathDigits", () => {
  it("converts Persian and Arabic-Indic digits to ASCII", () => {
    expect(normalizeMathDigits("۲۵۸۴۰۱۶۳۹۷۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩"))
      .toBe("258401639701234567890123456789");
  });

  it("leaves non-digit math syntax and prose untouched", () => {
    expect(normalizeMathDigits("x_{۲} + فارسی = ۴"))
      .toBe("x_{2} + فارسی = 4");
  });
});
