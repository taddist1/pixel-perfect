import { z } from "zod";
import { SUPPORT_WHATSAPP } from "@/lib/profile-followup";
import { isMachineSkill } from "@/lib/technician-skills";
import { whatsappUrl } from "@/lib/whatsapp";

/** Stored on the profile at account creation so this page can be compared with the general sign-up. */
export const TECHNICIAN_SOURCE = "technician_landing";
export const TECHNICIAN_PROFESSION = "تقني آلات القهوة";
export const TECHNICIAN_WHATSAPP_MESSAGE = "بغيت نتسجل كتقني فقهوتي";

export const technicianSignupSchema = z.object({
  name: z.string().trim().min(2, "كتب الاسم ديالك.").max(100, "الاسم طويل بزاف."),
  phoneDigits: z.string().regex(/^[67]\d{8}$/, "رقم واتساب غير صحيح — كتب 9 أرقام كتبدا بـ 6 أو 7."),
  city: z.string().trim().min(1, "اختار المدينة ديالك.").max(60),
  skills: z.array(z.string()).max(60),
  password: z.string().min(6, "كلمة السر خاصها 6 حروف على الأقل.").max(72, "كلمة السر طويلة بزاف."),
});
export type TechnicianSignup = z.infer<typeof technicianSignupSchema>;

/** Accept 06…, +212… or pasted numbers with spaces and keep the 9 national digits. */
export function localPhoneDigits(value: string): string {
  return value.replace(/\D/g, "").replace(/^(00)?212/, "").replace(/^0+/, "").slice(0, 9);
}

/** Phone accounts sign in with a synthetic address derived from the number. */
export function technicianLoginEmail(phoneDigits: string): string {
  return `212${phoneDigits}@phone.kahwaty.online`;
}

/** The profile written right after the account exists; the profession is never a choice. */
export function technicianProfile(input: TechnicianSignup) {
  return {
    full_name: input.name,
    phone: `+212${input.phoneDigits}`,
    city: input.city,
    account_type: "seeker" as const,
    profession: TECHNICIAN_PROFESSION,
    skills: [...new Set(input.skills.filter(isMachineSkill))],
  };
}

export function technicianWhatsappUrl(): string {
  return whatsappUrl(SUPPORT_WHATSAPP, TECHNICIAN_WHATSAPP_MESSAGE);
}
