import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { isFreshSignup, signupContact } from "./signup-notify";

/**
 * Emails the platform owner about the authenticated caller's just-created
 * account. A caller can never scan or trigger alerts for other accounts.
 * Email signups alert after confirmation, when their first session exists.
 */
export const notifyNewSignup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: found } = await supabaseAdmin.auth.admin.getUserById(context.userId);
      const user = found?.user;
      if (!user || user.id !== context.userId || !isFreshSignup(user.created_at)) return { ok: true };
      const provider = user.app_metadata?.["provider"];
      const { method, contact } = signupContact(user.email);
      const fullName = user.user_metadata?.["full_name"] ?? user.user_metadata?.["name"];
      const { sendTemplateEmail } = await import("@/lib/email-templates/send-email");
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
    return { ok: true };
  });
