import { expect, it } from "vitest";
import { machineGroups, machineSkill, matchesMachine, toggleMachineSkill } from "@/lib/technician-skills";

it("offers all requested espresso brands", () => {
  expect(machineGroups.find((g) => g.id === "espresso")?.brands).toEqual(["La Marzocco", "Victoria Arduino", "Nuova Simonelli", "Slayer", "La Cimbali", "Faema", "Rancilio", "Wega", "Astoria", "Expobar", "Bezzera"]);
});
it("offers all requested automatic machine brands", () => {
  expect(machineGroups.find((g) => g.id === "automatic")?.brands).toEqual(["Franke", "Schaerer", "WMF", "Jura", "Saeco", "Nespresso Professional"]);
});
it("offers all requested grinder brands", () => {
  expect(machineGroups.find((g) => g.id === "grinder")?.brands).toEqual(["Mazzer", "Mahlkönig", "Eureka", "Fiorenzato", "Victoria Arduino (Mythos)"]);
});
it("matches a technician only to their declared machine brand and category", () => {
  const skills = [machineSkill("espresso", "Victoria Arduino"), machineSkill("automatic", "WMF")];
  expect(matchesMachine(skills, "تقني آلات القهوة", "espresso", "Victoria Arduino")).toBe(true);
  expect(matchesMachine(skills, "تقني آلات القهوة", "grinder", "Victoria Arduino (Mythos)")).toBe(false);
  expect(matchesMachine(skills, "تقني آلات القهوة", "", "WMF")).toBe(true);
  expect(matchesMachine(skills, "بارستا", "", "WMF")).toBe(false);
  expect(matchesMachine(null, "تقني آلات القهوة", "automatic", "WMF")).toBe(false);
  expect(matchesMachine(null, "بارستا", "", "")).toBe(true);
});
it("supports multiple brands without losing existing skills or duplicating selections", () => {
  const value = machineSkill("espresso", "La Marzocco");
  const added = toggleMachineSkill(["صيانة الآلات"], value, true);
  expect(added).toEqual(["صيانة الآلات", "ماكينات إسبريسو: La Marzocco"]);
  expect(toggleMachineSkill(added, value, true)).toEqual(added);
  expect(toggleMachineSkill(added, value, false)).toEqual(["صيانة الآلات"]);
});