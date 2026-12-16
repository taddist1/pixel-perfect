export const professionGroups = [
  { id: "distributor", label: "موزع القهوة" },
  { id: "roaster", label: "تحميص القهوة" },
  { id: "technician", label: "تقني آلات القهوة" },
  { id: "barista", label: "بارستا" },
  { id: "waiter", label: "سرباي / نادل" },
  { id: "manager", label: "مسير مقهى / مطعم" },
  { id: "cook", label: "طباخ" },
  { id: "cashier", label: "كاشير" },
  { id: "cleaning", label: "نظافة" },
  { id: "delivery", label: "توصيل" },
  { id: "other", label: "أخرى" },
  { id: "support", label: "مهن مساندة" },
] as const;

export type ProfessionGroup = (typeof professionGroups)[number]["id"];

export const homeProfessionSections: { title: string; groups: ProfessionGroup[] }[] = [
  { title: "القهوة والتوريد", groups: ["distributor", "roaster"] },
  { title: "خدمة المقهى", groups: ["barista", "waiter", "cashier", "manager", "cook"] },
  { title: "مهن مساندة للمقهى", groups: ["technician", "cleaning", "delivery", "other"] },
];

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
  if (group === "roaster") return value.includes(normalize("تحميص")) || value.includes(normalize("محمص"));
  const exactLabels: Partial<Record<ProfessionGroup, string>> = {
    distributor: "موزع القهوة",
    manager: "مسير مقهى / مطعم",
    cook: "طباخ",
    cashier: "كاشير",
    cleaning: "نظافة",
    delivery: "توصيل",
    other: "أخرى",
  };
  const label = exactLabels[group];
  if (label) return value === normalize(label);
  return !technician && !barista && !waiter;
}
