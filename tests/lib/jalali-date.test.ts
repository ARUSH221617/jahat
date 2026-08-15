/**
 * @jest-environment node
 */

import {
  normalizeDateDigits,
  parseJalaliDateTime,
  toJalaliDateInput,
  toTimeInput,
} from "@/lib/jalali-date";

describe("Jalali planner dates", () => {
  it("normalizes Persian and Arabic digits", () => {
    expect(normalizeDateDigits("۱۴۰۵/۰۵/۲۴ ١٢:٣٠")).toBe(
      "1405/05/24 12:30"
    );
  });

  it("round-trips a Jalali date and local time", () => {
    const parsed = parseJalaliDateTime("۱۴۰۵/۰۵/۲۴", "09:30");

    expect(parsed).not.toBeNull();
    expect(parsed?.toISOString()).toBe("2026-08-15T06:00:00.000Z");
    expect(toJalaliDateInput(parsed!)).toBe("1405/05/24");
    expect(toTimeInput(parsed!)).toBe("09:30");
  });

  it("rejects invalid Jalali dates and times", () => {
    expect(parseJalaliDateTime("1405/13/01", "09:00")).toBeNull();
    expect(parseJalaliDateTime("1405/05/24", "25:00")).toBeNull();
  });
});
