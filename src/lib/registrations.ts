export type Registration = {
  id: string;
  created_at: string;
  email: string | null;
  login_phone: string | null;
  full_name: string | null;
  city: string | null;
  phone: string | null;
  account_type: "owner" | "seeker" | null;
  profession: string | null;
  experience_years: number | null;
  avatar_url: string | null;
  is_available: boolean;
  skills: string[];
  /** Landing page the account came from; null means the general sign-up. */
  signup_source: string | null;
};

/** Count all registered accounts independently from table search and filters. */
export function registrationCounts(rows: Registration[]) {
  const owners = rows.filter((row) => row.account_type === "owner").length;
  const seekers = rows.filter((row) => row.account_type === "seeker").length;
  const incomplete = rows.filter((row) => missingRegistrationFields(row).length > 0).length;
  return { total: rows.length, owners, seekers, unspecified: rows.length - owners - seekers, incomplete, complete: rows.length - incomplete };
}

/** Compare a landing page with the general sign-up: accounts created, and how many have profession and city filled. */
export function signupSourceCounts(rows: Registration[], source: string) {
  const ready = (row: Registration) => !!row.profession?.trim() && !!row.city?.trim();
  const fromSource = rows.filter((row) => row.signup_source === source);
  const general = rows.filter((row) => !row.signup_source);
  return {
    source: { total: fromSource.length, ready: fromSource.filter(ready).length },
    general: { total: general.length, ready: general.filter(ready).length },
  };
}

/** Phone accounts sign in with a synthetic email; recover the local number from it. */
export function loginPhoneFromEmail(email: string | null | undefined): string | null {
  const match = /^212(\d{9})@phone\.kahwaty\.online$/i.exec(email?.trim() ?? "");
  return match ? `0${match[1]}` : null;
}

/** Open the admin's email app with a manual, participant-specific reminder. */
export function registrationFollowupEmailUrl(row: Registration): string | null {
  const email = row.email?.trim();
  if (!email || !/^[^\s@?&#]+@[^\s@?&#]+\.[^\s@?&#]+$/.test(email) || /@phone\.kahwaty\.online$/i.test(email)) return null;
  const missing = missingRegistrationFields(row);
  if (!missing.length) return null;
  const greeting = row.full_name?.trim() ? `سلام ${row.full_name.trim()}،` : "سلام،";
  const body = `${greeting}\n\nمعك إدارة منصة قهوتي. لاحظنا أن الملف ديالك باقي فيه معلومات ناقصة: ${missing.join("، ")}.\n\nدخل لحسابك من هنا https://kahwaty.online/account، كمّل المعلومات وعدّلها بنفسك، ومن بعد اضغط على «حفظ».\n\nإلا احتجتي مساعدة جاوبنا على هاد الإيميل. شكراً ليك.`;
  return `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent("إكمال الملف ديالك في منصة قهوتي")}&body=${encodeURIComponent(body)}`;
}

function phoneKey(value: string): string {
  let digits = value.replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.startsWith("212")) digits = digits.slice(3);
  return digits.replace(/^0/, "");
}

/** Matches by name, email, or phone in any common Moroccan format. */
export function matchesRegistration(row: Registration, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  if (row.full_name?.toLowerCase().includes(q) || row.email?.toLowerCase().includes(q)) return true;
  const digits = phoneKey(q);
  if (digits.length < 3 || /[^\d\s+().-]/.test(q)) return false;
  return [row.phone, row.login_phone].some((phone) => !!phone && phoneKey(phone).includes(digits));
}

/** What an incomplete registration still lacks, by account type. */
export type RegistrationFields = Pick<Registration, "full_name" | "city" | "phone" | "account_type" | "profession" | "experience_years" | "avatar_url" | "skills">;

/** Wait for the role check; admins do not need incomplete-profile reminders. */
export function shouldShowRegistrationStatus(isAdmin: boolean | null, complete: boolean): boolean {
  return isAdmin === false || (isAdmin === true && complete);
}

/** The instant message a registrant sees: success when complete, otherwise what is still missing. */
export function registrationStatus(row: RegistrationFields): { complete: boolean; missing: string[]; message: string } {
  const missing = missingRegistrationFields(row);
  return missing.length
    ? { complete: false, missing, message: `التسجيل ديالك باقي ناقص. خاصك تزيد: ${missing.join("، ")}.` }
    : { complete: true, missing, message: "تمت عملية التسجيل بنجاح ✓ الملف ديالك مكتمل." };
}

export function missingRegistrationFields(row: RegistrationFields): string[] {
  const missing: string[] = [];
  if (!row.account_type) missing.push("نوع الحساب");
  if (!row.full_name?.trim()) missing.push("الاسم");
  if (!row.phone?.trim()) missing.push("رقم الهاتف");
  if (!row.city?.trim()) missing.push("المدينة");
  if (row.account_type === "owner") return missing;
  if (!row.profession?.trim()) missing.push("المهنة");
  if (row.experience_years === null) missing.push("سنوات الخبرة");
  if (!(row.skills ?? []).some((skill) => skill.trim())) missing.push("المهارات");
  if (!row.avatar_url?.trim()) missing.push("الصورة الشخصية");
  return missing;
}
