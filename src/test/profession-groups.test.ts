import { describe, expect, it } from "vitest";
import { homeProfessionSections, isProfessionGroup, matchesProfessionGroup } from "@/lib/profession-groups";

describe("profession groups used by the clickable home-page counts", () => {
  it("keeps distributors first and separate from supporting professions on the homepage", () => {
    expect(homeProfessionSections[0]?.groups[0]).toBe("distributor");
    expect(homeProfessionSections[0]?.groups).toEqual(["distributor", "roaster"]);
    expect(homeProfessionSections[2]?.groups).toEqual(["technician", "cleaning", "delivery", "other"]);
  });

  it.each([
    ["موزع القهوة", "distributor"],
    ["تحميص القهوة", "roaster"],
    ["مسير مقهى / مطعم", "manager"],
    ["طباخ", "cook"],
    ["كاشير", "cashier"],
    ["نظافة", "cleaning"],
    ["توصيل", "delivery"],
    ["أخرى", "other"],
  ] as const)("opens only the selected profession %s", (profession, group) => {
    expect(isProfessionGroup(group)).toBe(true);
    expect(matchesProfessionGroup(profession, group)).toBe(true);
    expect(matchesProfessionGroup("بارستا", group)).toBe(false);
    expect(matchesProfessionGroup(null, group)).toBe(false);
  });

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
