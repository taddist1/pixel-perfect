import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { loginPhoneFromEmail, type Registration } from "@/lib/registrations";

type AuthContext = { userId: string; supabase: { rpc: (fn: "has_role", args: { _user_id: string; _role: "admin" }) => PromiseLike<{ data: boolean | null }> } };

async function assertAdmin(context: AuthContext) {
  const { data } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (!data) throw new Error("هاد الصفحة خاصة بالمدير.");
}

/** Every account, including ones whose profile is incomplete and so hidden from public lists. */
export const listRegistrations = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ registrations: Registration[] }> => {
    await assertAdmin(context as unknown as AuthContext);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const users: { id: string; email?: string | undefined; created_at: string }[] = [];
    for (let page = 1; page <= 20; page++) {
      const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 1000 });
      if (error) throw new Error("تعذر تحميل التسجيلات.");
      users.push(...data.users);
      if (data.users.length < 1000) break;
    }
    const { data: profiles, error } = await supabaseAdmin.from("profiles")
      .select("id,full_name,city,phone,account_type,profession,experience_years,avatar_url,is_available,skills,signup_source").limit(20000);
    if (error) throw new Error("تعذر تحميل التسجيلات.");
    const byId = new Map((profiles ?? []).map((profile) => [profile.id, profile]));
    const registrations = users.map((user): Registration => {
      const profile = byId.get(user.id);
      const loginPhone = loginPhoneFromEmail(user.email);
      return {
        id: user.id,
        created_at: user.created_at,
        email: loginPhone ? null : user.email ?? null,
        login_phone: loginPhone,
        full_name: profile?.full_name ?? null,
        city: profile?.city ?? null,
        phone: profile?.phone ?? null,
        account_type: profile?.account_type ?? null,
        profession: profile?.profession ?? null,
        experience_years: profile?.experience_years ?? null,
        avatar_url: profile?.avatar_url ?? null,
        is_available: profile?.is_available ?? true,
        skills: profile?.skills ?? [],
        signup_source: profile?.signup_source ?? null,
      };
    }).sort((a, b) => b.created_at.localeCompare(a.created_at));
    return { registrations };
  });

const text = (max: number) => z.string().trim().max(max).transform((value) => value || null).nullable();
const updateSchema = z.object({
  id: z.string().uuid(),
  full_name: text(100),
  city: text(60),
  phone: z.string().trim().max(20).regex(/^[+\d\s().-]*$/, "رقم الهاتف غير صالح").transform((value) => value || null).nullable(),
  account_type: z.enum(["owner", "seeker"]).nullable(),
  profession: text(60),
  experience_years: z.number().int().min(0).max(60).nullable(),
  is_available: z.boolean(),
  skills: z.array(z.string().trim().min(1).max(80)).max(50),
});

/** Admin correction of a participant's own profile fields; the photo stays the participant's. */
export const updateRegistration = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => updateSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as unknown as AuthContext);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: account, error: accountError } = await supabaseAdmin.auth.admin.getUserById(data.id);
    if (accountError || !account.user) throw new Error("هاد الحساب ما بقاش موجود.");
    const { error } = await supabaseAdmin.from("profiles")
      .upsert({ ...data, updated_at: new Date().toISOString() }, { onConflict: "id" });
    if (error) throw new Error("ما تحفظش التعديل. عاود المحاولة.");
    return { ok: true };
  });
