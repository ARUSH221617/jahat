import "@testing-library/jest-dom";
import { destination, schedule } from "../src/app/(student)/learn/policy";
describe("review scheduling", () => {
  const now = new Date("2026-01-01T10:00Z");
  it("resets a missed review and never mutates the clock", () => {
    expect(schedule(4, false, now)).toEqual({
      box: 0,
      dueAt: new Date("2026-01-02T10:00Z"),
    });
    expect(now.getUTCDate()).toBe(1);
  });
  it("caps intervals at the final box", () => {
    expect(schedule(5, true, now)).toEqual({
      box: 5,
      dueAt: new Date("2026-01-17T10:00Z"),
    });
  });
});
it.each([
  "//example.org",
  "/learner",
  "/learn/../admin",
  "/learn/%2e%2e/admin",
  "javascript:alert(1)",
  null,
])("rejects an unsafe destination %s", (url) =>
  expect(destination(url)).toBeNull(),
);
it("preserves lesson links", () =>
  expect(destination("/dashboard/learn/math?lesson=x")).toBe(
    "/dashboard/learn/math?lesson=x",
  ));
