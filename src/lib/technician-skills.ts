export const machineGroups = [
  { id: "espresso", label: "ماكينات إسبريسو", brands: ["La Marzocco", "Victoria Arduino", "Nuova Simonelli", "Slayer", "La Cimbali", "Faema", "Rancilio", "Wega", "Astoria", "Expobar", "Bezzera"] },
  { id: "automatic", label: "ماكينات أوتوماتيكية", brands: ["Franke", "Schaerer", "WMF", "Jura", "Saeco", "Nespresso Professional"] },
  { id: "grinder", label: "مطاحن القهوة", brands: ["Mazzer", "Mahlkönig", "Eureka", "Fiorenzato", "Victoria Arduino (Mythos)"] },
] as const;

export function machineSkill(groupId: string, brand: string) {
  const group = machineGroups.find((item) => item.id === groupId);
  return group ? `${group.label}: ${brand}` : "";
}

export const machineSkills = machineGroups.flatMap((group) => group.brands.map((brand) => machineSkill(group.id, brand)));
export function isMachineSkill(skill: string) { return machineSkills.includes(skill); }
export function isTechnician(profession: string | null | undefined) { return profession === "تقني آلات القهوة"; }

export function toggleMachineSkill(skills: string[], value: string, selected: boolean) {
  if (!isMachineSkill(value)) return skills;
  return selected ? [...new Set([...skills, value])] : skills.filter((skill) => skill !== value);
}

export function matchesMachine(skills: string[] | null, profession: string | null, groupId: string, brand: string) {
  if (!groupId && !brand) return true;
  if (!isTechnician(profession)) return false;
  return machineGroups.some((group) => (!groupId || group.id === groupId) && group.brands.some((item) => (!brand || item === brand) && (skills ?? []).includes(machineSkill(group.id, item))));
}