import { beforeEach, expect, it, vi } from "vitest";

const adminId = "7a0d3f52-0c2e-4e0b-9a55-0a4f3f1f6f11";
const mocks = vi.hoisted(() => ({ rpc: vi.fn(), listUsers: vi.fn(), getUserById: vi.fn(), select: vi.fn(), upsert: vi.fn(), targetRole: vi.fn(), deleteEq: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  const run = (validate: (input: unknown) => unknown) => (handler: (input: unknown) => unknown) =>
    (input?: { data: unknown }) => handler({ data: validate(input?.data), context: { userId: adminId, supabase: { rpc: mocks.rpc } } });
  return { middleware: () => ({ handler: run((x) => x), inputValidator: (validate: (input: unknown) => unknown) => ({ handler: run(validate) }) }) };
} }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {
  auth: { admin: { listUsers: mocks.listUsers, getUserById: mocks.getUserById } },
  from: () => ({ select: () => ({ limit: mocks.select, eq: () => ({ eq: () => ({ maybeSingle: mocks.targetRole }) }) }), upsert: mocks.upsert, delete: () => ({ eq: mocks.deleteEq }) }),
} }));
import { hideRegistration, listRegistrations, restoreRegistration, updateRegistration } from "@/lib/registrations.functions";
import { awaitsVerification, duplicateRegistrations, loginPhoneFromEmail, matchesRegistration, missingRegistrationFields, registrationCounts, registrationFollowupEmailUrl, registrationStatus, shouldShowRegistrationStatus, type Registration } from "@/lib/registrations";
import { machineSkills } from "@/lib/technician-skills";

const id = "d409995c-64bc-49b8-84cc-83020fbc6da9";
const incomplete: Registration = { id, created_at: "2026-12-07T11:00:00Z", email: null, login_phone: "0695316024", full_name: "سعيد بوكام",
  city: null, phone: null, account_type: null, profession: null, experience_years: null, avatar_url: null, is_available: true, skills: [], signup_source: null, hidden: false };
const edit = { id, full_name: "سعيد بوكام", city: "فاس", phone: "0695316024", account_type: "seeker" as const, profession: "بارستا", experience_years: 2, is_available: true, skills: [] };

it("prepares a manual email reminder addressed to an incomplete email registrant", () => {
  const row = { ...incomplete, email: "participant+test@example.com", account_type: "owner" as const, phone: "0695316024" };
  const url = registrationFollowupEmailUrl(row);
  if (!url) throw new Error("Expected email reminder");
  const parsed = new URL(url);
  expect(decodeURIComponent(parsed.pathname)).toBe("participant+test@example.com");
  const body = parsed.searchParams.get("body") ?? "";
  expect(body).toContain("https://kahwaty.online/account");
  expect(body).toContain("المدينة");
  expect(body).not.toContain("المهنة");
  expect(body).not.toContain("رقم الهاتف");
  expect([...parsed.searchParams.keys()].sort()).toEqual(["body", "subject"]);
});

it("does not offer reminders for complete files or unusable and synthetic email addresses", () => {
  expect(registrationFollowupEmailUrl(incomplete)).toBeNull();
  expect(registrationFollowupEmailUrl({ ...incomplete, email: "212695316024@phone.kahwaty.online" })).toBeNull();
  expect(registrationFollowupEmailUrl({ ...incomplete, email: "a@example.com\r\nBcc:other@example.com" })).toBeNull();
  expect(registrationFollowupEmailUrl({ ...incomplete, email: "a@example.com?bcc=other@example.com" })).toBeNull();
  expect(registrationFollowupEmailUrl({ ...incomplete, email: "a@example.com", account_type: "owner", city: "فاس", phone: "0695316024" })).toBeNull();
});

it("counts owners, seekers and unspecified accounts including incomplete profiles", () => {
  const rows: Registration[] = [incomplete, { ...incomplete, account_type: "owner", city: "فاس", phone: "0695316024" }, { ...incomplete, account_type: "owner" }, { ...incomplete, account_type: "seeker" }];
  expect(registrationCounts(rows)).toEqual({ total: 4, owners: 2, seekers: 1, unspecified: 1, complete: 1, incomplete: 3 });
  expect(registrationCounts([])).toEqual({ total: 0, owners: 0, seekers: 0, unspecified: 0, complete: 0, incomplete: 0 });
});

it("hides incomplete registration reminders for admins, without hiding them for participants", () => {
  const { complete } = registrationStatus(incomplete);
  expect(complete).toBe(false);
  expect(shouldShowRegistrationStatus(true, complete)).toBe(false);
  expect(shouldShowRegistrationStatus(false, complete)).toBe(true);
  expect(shouldShowRegistrationStatus(null, complete)).toBe(false);
  expect(shouldShowRegistrationStatus(true, true)).toBe(true);
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.rpc.mockResolvedValue({ data: true });
  mocks.listUsers.mockResolvedValue({ data: { users: [{ id, email: "212695316024@phone.kahwaty.online", created_at: "2026-12-07T11:00:00Z" }] }, error: null });
  mocks.select.mockResolvedValue({ data: [], error: null });
  mocks.getUserById.mockResolvedValue({ data: { user: { id } }, error: null });
  mocks.upsert.mockResolvedValue({ error: null });
  mocks.targetRole.mockResolvedValue({ data: null, error: null });
  mocks.deleteEq.mockResolvedValue({ error: null });
});

it("leaves hidden accounts out of the counters", () => {
  const owner = { ...incomplete, account_type: "owner" as const, city: "فاس", phone: "0695316024" };
  const rows: Registration[] = [owner, { ...owner, id: "2", hidden: true }, { ...incomplete, id: "3", account_type: "seeker", hidden: true }, { ...incomplete, id: "4" }];
  expect(registrationCounts(rows)).toEqual({ total: 2, owners: 1, seekers: 0, unspecified: 1, complete: 1, incomplete: 1 });
});

it("flags accounts sharing a phone in any format, whether visible or hidden", () => {
  const a = { ...incomplete, id: "a", login_phone: "0695316024" };
  const b = { ...incomplete, id: "b", login_phone: null, phone: "+212 695-316024", email: "b@example.com", hidden: true };
  const c = { ...incomplete, id: "c", login_phone: null, phone: "00212611111111" };
  const found = duplicateRegistrations([a, b, c]);
  expect(found.get("a")?.map((row) => row.id)).toEqual(["b"]);
  expect(found.get("b")?.map((row) => row.id)).toEqual(["a"]);
  expect(found.has("c")).toBe(false);
});

it("flags accounts sharing a real email, ignoring case and synthetic phone addresses", () => {
  const a = { ...incomplete, id: "a", login_phone: null, email: "Said@Example.com" };
  const b = { ...incomplete, id: "b", login_phone: null, email: " said@example.com " };
  const c = { ...incomplete, id: "c", login_phone: null, email: "212600000000@phone.kahwaty.online" };
  const d = { ...incomplete, id: "d", login_phone: null, email: "212600000000@PHONE.kahwaty.online" };
  const e = { ...incomplete, id: "e", login_phone: null, email: null, phone: "06" };
  const f = { ...incomplete, id: "f", login_phone: null, email: null, phone: "06" };
  const found = duplicateRegistrations([a, b, c, d, e, f]);
  expect(found.get("a")?.map((row) => row.id)).toEqual(["b"]);
  expect([...found.keys()].sort()).toEqual(["a", "b"]);
});

it("marks hidden accounts in the admin list", async () => {
  mocks.select.mockResolvedValueOnce({ data: [], error: null }).mockResolvedValueOnce({ data: [{ user_id: id }], error: null });
  const { registrations } = await listRegistrations();
  expect(registrations[0]).toMatchObject({ id, hidden: true });
});

it("hides and restores another member's account without deleting anything", async () => {
  await hideRegistration({ data: { id } });
  expect(mocks.upsert.mock.calls[0]?.[0]).toEqual({ user_id: id, hidden_by: adminId });
  await restoreRegistration({ data: { id } });
  expect(mocks.deleteEq).toHaveBeenCalledWith("user_id", id);
});

it("refuses to hide the admin's own account, another admin, or for a non-admin", async () => {
  await expect(hideRegistration({ data: { id: adminId } })).rejects.toThrow("ما تقدرش تخبي الحساب ديالك.");
  mocks.targetRole.mockResolvedValue({ data: { user_id: id }, error: null });
  await expect(hideRegistration({ data: { id } })).rejects.toThrow("ما يمكنش تخبي حساب ديال مدير.");
  mocks.rpc.mockResolvedValue({ data: false });
  await expect(hideRegistration({ data: { id } })).rejects.toThrow("هاد الصفحة خاصة بالمدير.");
  await expect(restoreRegistration({ data: { id } })).rejects.toThrow("هاد الصفحة خاصة بالمدير.");
  expect(mocks.upsert).not.toHaveBeenCalled();
  expect(mocks.deleteEq).not.toHaveBeenCalled();
});

it("lists an account even when its profile was never filled in", async () => {
  const { registrations } = await listRegistrations();
  expect(registrations).toHaveLength(1);
  expect(registrations[0]).toMatchObject({ id, login_phone: "0695316024", email: null, account_type: null });
});
it("refuses to list or edit registrations for a non-admin", async () => {
  mocks.rpc.mockResolvedValue({ data: false });
  await expect(listRegistrations()).rejects.toThrow();
  await expect(updateRegistration({ data: edit })).rejects.toThrow();
  expect(mocks.listUsers).not.toHaveBeenCalled();
  expect(mocks.upsert).not.toHaveBeenCalled();
});
it("saves an admin's edit to that participant's profile only", async () => {
  await updateRegistration({ data: edit });
  expect(mocks.upsert.mock.calls[0]?.[0]).toMatchObject({ id, city: "فاس", account_type: "seeker" });
  expect(mocks.upsert.mock.calls[0]?.[0]).not.toHaveProperty("avatar_url");
});
it("saves all 22 technician brands alongside existing skills in admin editing", async () => {
  const skills = ["صيانة الآلات", ...machineSkills];
  await updateRegistration({ data: { ...edit, profession: "تقني آلات القهوة", skills } });
  expect(mocks.upsert.mock.calls[0]?.[0]).toMatchObject({ skills });
  expect(skills).toHaveLength(23);
});
it("finds a participant by name or by phone in any format", () => {
  expect(loginPhoneFromEmail("212695316024@phone.kahwaty.online")).toBe("0695316024");
  expect(loginPhoneFromEmail("someone@gmail.com")).toBeNull();
  expect(matchesRegistration(incomplete, "0695316024")).toBe(true);
  expect(matchesRegistration(incomplete, "+212 695-316024")).toBe(true);
  expect(matchesRegistration(incomplete, "بوكام")).toBe(true);
  expect(matchesRegistration(incomplete, "0611111111")).toBe(false);
  expect(matchesRegistration(incomplete, "كريم")).toBe(false);
});
it("reports what an incomplete file lacks, without asking owners for worker details", () => {
  expect(missingRegistrationFields(incomplete)).toContain("نوع الحساب");
  expect(missingRegistrationFields({ ...incomplete, account_type: "owner", city: "فاس", phone: "0695316024" })).toEqual([]);
});

it("tells a registrant instantly whether registration succeeded or what is missing", () => {
  const partial = registrationStatus({ ...incomplete, account_type: "seeker", city: "فاس", phone: "0695316024" });
  expect(partial.complete).toBe(false);
  expect(partial.missing).toEqual(["المهنة", "سنوات الخبرة", "المهارات", "الصورة الشخصية"]);
  expect(partial.message).toContain("المهنة، سنوات الخبرة، المهارات، الصورة الشخصية");
  const done = registrationStatus({ ...incomplete, account_type: "seeker", city: "فاس", phone: "0695316024", profession: "بارستا", experience_years: 2, skills: ["لاتيه آرت"], avatar_url: "a/b.jpg" });
  expect(done).toMatchObject({ complete: true, missing: [] });
  expect(done.message).toContain("تمت عملية التسجيل بنجاح");
});

it("lists only unapproved technicians and distributors as waiting for approval", () => {
  const seeker: Registration = { ...incomplete, account_type: "seeker", profession: "تقني آلات القهوة" };
  expect(awaitsVerification(seeker)).toBe(true);
  expect(awaitsVerification({ ...seeker, profession: "موزع القهوة" })).toBe(true);
  expect(awaitsVerification({ ...seeker, profession: "بارستا", skills: ["صيانة الآلات"] })).toBe(true);
  expect(awaitsVerification({ ...seeker, verified: true })).toBe(false);
  expect(awaitsVerification({ ...seeker, hidden: true })).toBe(false);
  expect(awaitsVerification({ ...seeker, profession: "بارستا" })).toBe(false);
  expect(awaitsVerification({ ...seeker, account_type: "owner" })).toBe(false);
});
