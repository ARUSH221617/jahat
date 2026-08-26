/**
 * @jest-environment node
 */

import { normalizeBalePhone } from "@/services/BaleOtp";

describe("normalizeBalePhone", () => {
  it("returns empty or whitespace-only strings as empty strings after trimming", () => {
    expect(normalizeBalePhone("")).toBe("");
    expect(normalizeBalePhone("   ")).toBe("");
  });

  it("preserves numbers already starting with +", () => {
    expect(normalizeBalePhone("+989123456789")).toBe("+989123456789");
    expect(normalizeBalePhone("+1234567890")).toBe("+1234567890");
  });

  it("converts numbers starting with 00 to + prefix", () => {
    expect(normalizeBalePhone("00989123456789")).toBe("+989123456789");
    expect(normalizeBalePhone("001234567890")).toBe("+1234567890");
  });

  it("converts Iranian local numbers starting with 0 to +98 prefix", () => {
    expect(normalizeBalePhone("09123456789")).toBe("+989123456789");
    expect(normalizeBalePhone("09350000000")).toBe("+989350000000");
  });

  it("prepends + to numbers without lead 0 or + or 00 prefix", () => {
    expect(normalizeBalePhone("989123456789")).toBe("+989123456789");
    expect(normalizeBalePhone("9123456789")).toBe("+9123456789");
  });

  it("trims leading and trailing whitespace before normalizing", () => {
    expect(normalizeBalePhone("  09123456789  ")).toBe("+989123456789");
    expect(normalizeBalePhone("  +989123456789 \t\n")).toBe("+989123456789");
    expect(normalizeBalePhone("  00989123456789  ")).toBe("+989123456789");
  });
});
