import { expect, it } from "vitest";
import { signupSourceCounts, type Registration } from "@/lib/registrations";
import { machineSkill } from "@/lib/technician-skills";
import { TECHNICIAN_SOURCE, localPhoneDigits, technicianLoginEmail, technicianProfile, technicianSignupSchema, technicianWhatsappUrl } from "@/lib/technician-signup";

const valid = { name: "يوسف", phoneDigits: "612345678", city: "الدار البيضاء", skills: [machineSkill("espresso", "La Marzocco")], password: "secret1" };

it("always registers the account as a coffee-machine technician", () => {
  const profile = technicianProfile(technicianSignupSchema.parse(valid));
  expect(profile.profession).toBe("تقني آلات القهوة");
  expect(profile.account_type).toBe("seeker");
  expect(profile).toMatchObject({ full_name: "يوسف", city: "الدار البيضاء", phone: "+212612345678" });
});

it("keeps only brands from the existing list", () => {
  const profile = technicianProfile({ ...valid, skills: [...valid.skills, "ماركة مخترعة", ...valid.skills] });
  expect(profile.skills).toEqual(["ماكينات إسبريسو: La Marzocco"]);
});

it("accepts only Moroccan mobile numbers and requires name, city and a 6-character password", () => {
  expect(technicianSignupSchema.safeParse(valid).success).toBe(true);
  for (const phoneDigits of ["512345678", "61234567", "0612345678", "6123456789"]) {
    expect(technicianSignupSchema.safeParse({ ...valid, phoneDigits }).success).toBe(false);
  }
  expect(technicianSignupSchema.safeParse({ ...valid, name: " " }).success).toBe(false);
  expect(technicianSignupSchema.safeParse({ ...valid, city: "" }).success).toBe(false);
  expect(technicianSignupSchema.safeParse({ ...valid, password: "12345" }).success).toBe(false);
});

it("signs in with the WhatsApp number, like other phone accounts", () => {
  expect(technicianLoginEmail("612345678")).toBe("212612345678@phone.kahwaty.online");
});

it("opens WhatsApp with the platform number and the requested message", () => {
  const url = new URL(technicianWhatsappUrl());
  expect(url.origin + url.pathname).toBe("https://wa.me/212699768078");
  expect(url.searchParams.get("text")).toBe("بغيت نتسجل كتقني فقهوتي");
});

it("counts technician-page sign-ups separately from the general sign-up", () => {
  const base: Registration = { id: "1", created_at: "2026-12-16T00:00:00Z", email: null, login_phone: null, full_name: null, city: null, phone: null,
    account_type: null, profession: null, experience_years: null, avatar_url: null, is_available: true, skills: [], signup_source: null, hidden: false };
  const rows = [
    base,
    { ...base, profession: "بارستا", city: "فاس" },
    { ...base, signup_source: TECHNICIAN_SOURCE, profession: "تقني آلات القهوة", city: "طنجة" },
    { ...base, signup_source: TECHNICIAN_SOURCE },
  ];
  expect(signupSourceCounts(rows, TECHNICIAN_SOURCE)).toEqual({ source: { total: 2, ready: 1 }, general: { total: 2, ready: 1 } });
});

it("reads the number however the technician writes it", () => {
  for (const typed of ["0612345678", "+212 612-345-678", "00212612345678", "612345678"]) {
    expect(localPhoneDigits(typed)).toBe("612345678");
  }
});
