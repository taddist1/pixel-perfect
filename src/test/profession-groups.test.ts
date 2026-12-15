import { describe, expect, it } from "vitest";
import { matchesProfessionGroup } from "@/lib/profession-groups";

describe("profession groups used by the clickable home-page counts", () => {
  it("puts coffee-machine technicians in the technician group", () => {
    expect(matchesProfessionGroup("تقني آلات القهوة", "technician")).toBe(true);
    expect(matchesProfessionGroup("بارستا", "technician")).toBe(false);
  });

  it("puts baristas in the barista group", () => {
    expect(matchesProfessionGroup("بارستا", "barista")).toBe(true);
    expect(matchesProfessionGroup("سرباي / نادل", "barista")).toBe(false);
  });

  it("puts servers in the waiter group", () => {
    expect(matchesProfessionGroup("سرباي / نادل", "waiter")).toBe(true);
    expect(matchesProfessionGroup("تقني آلات القهوة", "waiter")).toBe(false);
  });

  it("puts the remaining named professions in support without counting missing professions", () => {
    expect(matchesProfessionGroup("موزع القهوة", "support")).toBe(true);
    expect(matchesProfessionGroup("نظافة", "support")).toBe(true);
    expect(matchesProfessionGroup("تقني آلات القهوة", "support")).toBe(false);
    expect(matchesProfessionGroup("بارستا", "support")).toBe(false);
    expect(matchesProfessionGroup("سرباي / نادل", "support")).toBe(false);
    expect(matchesProfessionGroup("", "support")).toBe(false);
    expect(matchesProfessionGroup(null, "support")).toBe(false);
  });
});
