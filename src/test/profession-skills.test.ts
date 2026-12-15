import { expect, it } from "vitest";
import { professions } from "@/lib/constants";
import { keepProfessionSkills, professionSkills, skillsForProfession } from "@/lib/profession-skills";

it("gives every profession its own non-empty skill profile", () => {
  const profiles = professions.map((profession) => skillsForProfession(profession));
  expect(profiles.every((skills) => skills.length > 0)).toBe(true);
  expect(new Set(profiles.map((skills) => skills.join("|"))).size).toBe(professions.length);
  expect(Object.keys(professionSkills)).toEqual(professions);
});

it("shows coffee distribution skills without barista or waiter skills", () => {
  const skills = skillsForProfession("موزع القهوة");
  expect(skills).toContain("التوزيع والتسليم");
  expect(skills).toContain("التفاوض التجاري");
  expect(skills).not.toContain("لاتيه آرت");
  expect(skills).not.toContain("خدمة الطاولات");
});

it("shows barista and technician skills in their separate profiles", () => {
  expect(skillsForProfession("بارستا")).toContain("لاتيه آرت");
  expect(skillsForProfession("بارستا")).not.toContain("صيانة الآلات");
  expect(skillsForProfession("تقني آلات القهوة")).toContain("صيانة الآلات");
  expect(skillsForProfession("تقني آلات القهوة")).not.toContain("خدمة الطاولات");
});

it("removes another profession's skills on a change while preserving custom entries", () => {
  const previous = ["لاتيه آرت", "خدمة الطاولات", "خدمة العملاء", "مهارة مخصصة", "ماكينات إسبريسو: La Marzocco"];
  expect(keepProfessionSkills(previous, "موزع القهوة")).toEqual(["خدمة العملاء", "مهارة مخصصة"]);
  expect(keepProfessionSkills(previous, "تقني آلات القهوة")).toEqual(["مهارة مخصصة", "ماكينات إسبريسو: La Marzocco"]);
});

it("offers no standard skills before a profession is selected", () => {
  expect(skillsForProfession("")).toEqual([]);
  expect(skillsForProfession(null)).toEqual([]);
});
