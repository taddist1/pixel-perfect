import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { sendQueuedPush } from "@/lib/push.server";

/** Sends phone/browser push for queued notifications (created by database triggers). */
export const flushPush = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async () => sendQueuedPush());
