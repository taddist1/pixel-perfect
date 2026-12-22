import { missingRegistrationFields } from "@/lib/registrations";

type FollowupProfile = {
  full_name: string | null;
  phone: string | null;
  city: string | null;
  account_type?: "owner" | "seeker" | null;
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
  const greeting = profile.full_name?.trim() ? `سلام ${profile.full_name.trim()}،` : "سلام،";
  let text: string;
  if (profile.account_type === "owner") {
    const missing = missingRegistrationFields({ ...profile, account_type: "owner", skills: profile.skills ?? [] });
    if (!missing.length) {
      text = `سلام ${profile.full_name?.trim()}، مرحبا بيك فمنصة قهوتي!\nهنيئا لك بتسجيلك كصاحب مشروع ف${profile.city?.trim()}. من دابا تقدر تلقى تقنيين وباريستا والنصائح في مدونة قهوتي فمدينتك، وتشوف سوق الماكينات المستعملة.\nإلا بغيتو شي مساعدة، جاوبونا هنا. مرحبا بيكم مرة أخرى.`;
    } else {
      const cityReminder = profile.city?.trim() ? "" : "زيد المدينة ديالك فالحساب باش نوريوك الناس اللي قراب ليك: https://kahwaty.online/account . ";
      text = `${greeting} مرحبا بيك فمنصة قهوتي، معك الإدارة. شكراً على التسجيل ديالك. من دابا تقدر تنشر عرض خدمة وتلقى تقنيين وباريستا وعمال فمدينتك، وتطلب تقني فحالة طوارئ: https://kahwaty.online/post-job . ${cityReminder}إلا احتجتي شي مساعدة جاوبنا هنا. مرحبا بيك.`;
    }
  } else if (profile.account_type === null) {
    text = `${greeting} معك إدارة منصة قهوتي. شكراً على التسجيل ديالك. باقي ما اخترتيش نوع الحساب: واش عندك مقهى ولا مشروع، ولا كتقلب على خدمة؟ دخل لحسابك واختار باش نكملو معاك: https://kahwaty.online/account . إلا احتجتي مساعدة جاوبنا هنا. شكراً.`;
  } else {
    const missing = missingRegistrationFields({ ...profile, account_type: "seeker", skills: profile.skills ?? [] });
    text = missing.length
      ? `${greeting} معك إدارة منصة قهوتي. ملفك باقي ناقص: ${missing.join("، ")}. دخل لحسابك وكمل المعلومات باش يكون ملفك واضح: https://kahwaty.online/account . إلا احتجتي مساعدة جاوبنا هنا. شكراً.`
      : `${greeting} معك إدارة منصة قهوتي، بغينا نتواصلو معاك بخصوص حسابك فالمنصة. https://kahwaty.online/account`;
  }
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}