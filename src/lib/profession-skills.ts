import { professions } from "@/lib/constants";
import { isMachineSkill } from "@/lib/technician-skills";

export const professionSkills = {
  "موزع القهوة": ["معرفة منتجات القهوة", "التفاوض التجاري", "إدارة المخزون", "التوزيع والتسليم", "خدمة العملاء"],
  "بارستا": ["لاتيه آرت", "V60", "كيمكس", "كولد برو", "قهوة مختصة", "معايرة المطحنة"],
  "مسير مقهى / مطعم": ["إدارة الفريق", "إدارة المخزون", "خدمة العملاء", "إعداد التقارير", "مراقبة الجودة"],
  "سرباي / نادل": ["خدمة الطاولات", "أخذ الطلبات", "خدمة العملاء", "ترتيب الصالة", "الدفع والحساب"],
  "طباخ": ["تحضير الأطباق", "سلامة الغذاء", "إدارة المطبخ", "تنسيق الأطباق", "مراقبة الجودة"],
  "تقني آلات القهوة": ["صيانة الآلات", "تشخيص الأعطال", "تركيب الآلات", "معايرة المطاحن", "الصيانة الوقائية"],
  "كاشير": ["الدفع والحساب", "استعمال الصندوق", "خدمة العملاء", "إدارة الفواتير", "جرد الصندوق"],
  "نظافة": ["تنظيف وتعقيم", "سلامة الغذاء", "ترتيب مساحة العمل", "إدارة مواد التنظيف"],
  "توصيل": ["قيادة آمنة", "إدارة الطلبات", "خدمة العملاء", "معرفة مناطق المدينة", "التسليم في الوقت"],
  "أخرى": ["خدمة العملاء", "العمل الجماعي", "الالتزام بالوقت", "التعلم السريع"],
} as const satisfies Record<(typeof professions)[number], readonly string[]>;

export function skillsForProfession(profession: string | null | undefined): string[] {
  const match = (Object.keys(professionSkills) as (keyof typeof professionSkills)[]).find((item) => item === profession);
  return match ? [...professionSkills[match]] : [];
}

const knownSkills = new Set<string>(Object.values(professionSkills).flat());

export function isKnownProfessionSkill(skill: string): boolean {
  return knownSkills.has(skill);
}

/** Keep custom skills, but never carry another profession's standard or machine skills across. */
export function keepProfessionSkills(skills: string[], profession: string | null | undefined): string[] {
  const allowed = new Set(skillsForProfession(profession));
  return skills.filter((skill) => {
    if (isMachineSkill(skill)) return profession === "تقني آلات القهوة";
    return !isKnownProfessionSkill(skill) || allowed.has(skill);
  });
}
