export const professionGroups = [
  { id: "technician", label: "تقني آلات القهوة" },
  { id: "barista", label: "بارستا" },
  { id: "waiter", label: "سرباي / نادل" },
  { id: "support", label: "مهن مساندة" },
] as const;

export type ProfessionGroup = (typeof professionGroups)[number]["id"];

export function isProfessionGroup(value: unknown): value is ProfessionGroup {
  return typeof value === "string" && professionGroups.some((group) => group.id === value);
}

const normalize = (value: string) => value.trim().replace(/ي/g, "");

export function matchesProfessionGroup(profession: string | null | undefined, group: ProfessionGroup): boolean {
  const value = normalize(profession ?? "");
  if (!value) return false;

  const technician = value.includes(normalize("تقني"));
  const barista = value.includes(normalize("بارستا"));
  const waiter = value.includes(normalize("نادل"));

  if (group === "technician") return technician;
  if (group === "barista") return barista;
  if (group === "waiter") return waiter;
  return !technician && !barista && !waiter;
}
