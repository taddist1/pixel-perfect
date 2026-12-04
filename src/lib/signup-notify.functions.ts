import { createServerFn } from "@tanstack/react-start";
import { isFreshSignup, signupContact } from "./signup-notify";

/**
 * Emails the platform owner about a new registration. Public because a new
 * account has no session before email confirmation; it only sends the fixed
 * owner template, only for an account created minutes ago, once per account.
 */
export const notifyNewSignup = createServerFn({ method: "POST" })
  .inputValidator((input: { userId: string }) => {
    if (typeof input?.userId !== "string" || !/^[0-9a-f-]{36}$/i.test(input.userId)) throw new Error("Invalid user");
    return { userId: input.userId };
  })
  .handler(async ({ data }) => {
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: found } = await supabaseAdmin.auth.admin.getUserById(data.userId);
      const user = found?.user;
      if (!user || !isFreshSignup(user.created_at)) return { ok: false };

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
      return { ok: true };
    } catch (error) {
      console.error("signup alert failed", error);
      return { ok: false };
    }
  });
