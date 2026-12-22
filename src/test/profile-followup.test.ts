import { describe, expect, it } from "vitest";
import { missingProfileFields, profileFollowupUrl, registrationSupportUrl } from "@/lib/profile-followup";

const profile = { full_name: "عامل تجريبي", phone: "0612345678", city: "الرباط", profession: "باريستا", experience_years: 0, skills: ["القهوة"], avatar_url: "sample/avatar.jpg" };

describe("manual profile followup", () => {
  it("opens registration support at the owner's confirmed number", () => {
    const url = new URL(registrationSupportUrl());
    expect(url.origin + url.pathname).toBe("https://wa.me/212699768078");
    expect(url.searchParams.get("text")).toBeTruthy();
  });
  it("opens the participant's Moroccan WhatsApp number", () => {
    const url = profileFollowupUrl(profile);
    expect(url?.split("?")[0]).toBe("https://wa.me/212612345678");
  });
  it("accepts international and unprefixed Moroccan numbers", () => {
    for (const phone of ["+212 612345678", "00212612345678", "612345678"]) {
      expect(profileFollowupUrl({ ...profile, phone })?.split("?")[0]).toBe("https://wa.me/212612345678");
    }
  });
  it("does not invent a recipient for absent or invalid numbers", () => {
    for (const phone of [null, "", "123", "212123456789", "test@example.com"]) {
      expect(profileFollowupUrl({ ...profile, phone })).toBeNull();
    }
  });
  it("includes the missing information and the account link in the draft", () => {
    const incomplete = { ...profile, city: null, skills: [] };
    expect(missingProfileFields(incomplete)).toEqual(["المدينة", "المهارات"]);
    const url = profileFollowupUrl(incomplete);
    expect(url).not.toBeNull();
    const message = new URL(url ?? "https://invalid.test").searchParams.get("text");
    expect(message).toContain("المدينة، المهارات");
    expect(message).toContain("https://kahwaty.online/account");
  });
  it("counts zero years of experience as supplied information", () => {
    expect(missingProfileFields(profile)).toEqual([]);
    expect(missingProfileFields({ ...profile, experience_years: null })).toEqual(["سنوات الخبرة"]);
  });
  it("welcomes an owner without listing seeker-only fields", () => {
    const url = profileFollowupUrl({ ...profile, account_type: "owner", profession: null, experience_years: null, skills: [], avatar_url: null });
    const message = new URL(url ?? "https://invalid.test").searchParams.get("text");
    expect(message).toBe("سلام عامل تجريبي، مرحبا بيك فمنصة قهوتي، معك الإدارة. شكراً على التسجيل ديالك. من دابا تقدر تنشر عرض خدمة وتلقى تقنيين وباريستا وعمال فمدينتك، وتطلب تقني فحالة طوارئ: https://kahwaty.online/post-job . إلا احتجتي شي مساعدة جاوبنا هنا. مرحبا بيك.");
    for (const field of ["المهنة", "سنوات الخبرة", "المهارات", "الصورة الشخصية"]) {
      expect(message).not.toContain(field);
    }
  });
  it("asks an owner without a city to add it", () => {
    const url = profileFollowupUrl({ ...profile, account_type: "owner", city: null });
    const message = new URL(url ?? "https://invalid.test").searchParams.get("text");
    expect(message).toContain("https://kahwaty.online/post-job . زيد المدينة ديالك فالحساب باش نوريوك الناس اللي قراب ليك: https://kahwaty.online/account . إلا احتجتي");
  });
  it("keeps the incomplete-profile text for a seeker with missing skills", () => {
    const url = profileFollowupUrl({ ...profile, account_type: "seeker", skills: [] });
    const message = new URL(url ?? "https://invalid.test").searchParams.get("text");
    expect(message).toContain("ملفك باقي ناقص: المهارات.");
    expect(message).toContain("دخل لحسابك وكمل المعلومات باش يكون ملفك واضح");
  });
  it("asks an account with no chosen type to choose one", () => {
    const url = profileFollowupUrl({ ...profile, account_type: null });
    const message = new URL(url ?? "https://invalid.test").searchParams.get("text");
    expect(message).toBe("سلام عامل تجريبي، معك إدارة منصة قهوتي. شكراً على التسجيل ديالك. باقي ما اخترتيش نوع الحساب: واش عندك مقهى ولا مشروع، ولا كتقلب على خدمة؟ دخل لحسابك واختار باش نكملو معاك: https://kahwaty.online/account . إلا احتجتي مساعدة جاوبنا هنا. شكراً.");
  });
});