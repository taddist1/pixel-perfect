import { createServerFn } from "@tanstack/react-start";
import { isFreshSignup, signupContact, SIGNUP_ALERT_WINDOW_MS } from "./signup-notify";

/**
 * Emails the platform owner about just-created accounts. Public because a new
 * account has no session before email confirmation, so it takes no input: the
 * server itself finds the accounts created minutes ago, sends only the fixed
 * owner template, once per account, and tells the caller nothing about them.
 */
export const notifyNewSignup = createServerFn({ method: "POST" }).handler(async () => {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const since = new Date(Date.now() - SIGNUP_ALERT_WINDOW_MS).toISOString();
    const { data: recent } = await supabaseAdmin
      .from("profiles").select("id").gt("created_at", since).order("created_at", { ascending: false }).limit(10);
    if (!recent?.length) return { ok: true };
    const { sendTemplateEmail } = await import("@/lib/email-templates/send-email");
    for (const row of recent) {
      try {
        const { data: found } = await supabaseAdmin.auth.admin.getUserById(row.id);
        const user = found?.user;
        if (!user || !isFreshSignup(user.created_at)) continue;
        const provider = user.app_metadata?.["provider"];
        const { method, contact } = signupContact(user.email);
        const fullName = user.user_metadata?.["full_name"] ?? user.user_metadata?.["name"];
        await sendTemplateEmail("new-signup", "", {
          templateData: {
            name: typeof fullName === "string" ? fullName : "",
            contact,
            method: provider === "google" ? "google" : method,
            createdAt: user.created_at,
          },
          idempotencyKey: `new-signup-${user.id}`,
        });
      } catch (error) {
        console.error("signup alert failed", error);
      }
    }
  } catch (error) {
    console.error("signup alert failed", error);
  }
  return { ok: true };
});
