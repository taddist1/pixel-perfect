type FollowupProfile = {
  full_name: string | null;
  phone: string | null;
  city: string | null;
  profession: string | null;
  experience_years: number | null;
  skills: string[] | null;
  avatar_url: string | null;
};

/** The platform owner's WhatsApp number for registration help. */
export const SUPPORT_WHATSAPP = "212699768078";

export function registrationSupportUrl(): string {
  const message = "سلام، بغيت المساعدة باش نكمل معلومات التسجيل ديالي فـ kahwaty.online.";
  return `https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(message)}`;
}

export function missingProfileFields(profile: FollowupProfile): string[] {
  const missing: string[] = [];
  if (!profile.full_name?.trim()) missing.push("الاسم");
  if (!profile.phone?.trim()) missing.push("رقم الهاتف");
  if (!profile.city?.trim()) missing.push("المدينة");
  if (!profile.profession?.trim()) missing.push("المهنة");
  if (profile.experience_years === null) missing.push("سنوات الخبرة");
  if (!profile.skills?.some((skill) => skill.trim())) missing.push("المهارات");
  if (!profile.avatar_url?.trim()) missing.push("الصورة الشخصية");
  return missing;
}

export function profileFollowupUrl(profile: FollowupProfile): string | null {
  const raw = profile.phone?.trim();
  if (!raw || !/^[+\d\s().-]+$/.test(raw)) return null;
  let digits = raw.replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (/^0[5-7]\d{8}$/.test(digits)) digits = `212${digits.slice(1)}`;
  else if (/^[5-7]\d{8}$/.test(digits)) digits = `212${digits}`;
  if (!/^[1-9]\d{7,14}$/.test(digits)) return null;
  if (digits.startsWith("212") && !/^212[5-7]\d{8}$/.test(digits)) return null;
  const missing = missingProfileFields(profile);
  const greeting = profile.full_name?.trim() ? `سلام ${profile.full_name.trim()}،` : "سلام،";
  const text = missing.length
    ? `${greeting} معك إدارة منصة قهوتي. ملفك باقي ناقص: ${missing.join("، ")}. دخل لحسابك وكمل المعلومات باش يكون ملفك واضح: https://kahwaty.online/account . إلا احتجتي مساعدة جاوبنا هنا. شكراً.`
    : `${greeting} معك إدارة منصة قهوتي، بغينا نتواصلو معاك بخصوص حسابك فالمنصة. https://kahwaty.online/account`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}