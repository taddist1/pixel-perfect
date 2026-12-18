import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { flushPush } from "@/lib/push.functions";

const KEY = "qahwati_profile_reminder_checked";

/**
 * Once per visit, asks the database whether the signed-in member is due an incomplete-profile notice.
 * The database decides everything (who, how often, the text); this only triggers the check for the caller's own account.
 */
export function ProfileReminder() {
  const queryClient = useQueryClient();
  useEffect(() => {
    let active = true;
    async function check(userId: string | undefined) {
      if (!userId || !active) return;
      try {
        if (sessionStorage.getItem(KEY) === userId) return;
        sessionStorage.setItem(KEY, userId);
      } catch { return; }
      const { data } = await supabase.rpc("ensure_profile_reminder");
      if (data !== true || !active) return;
      flushPush().catch(() => {});
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
    }
    supabase.auth.getSession().then(({ data }) => check(data.session?.user.id));
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      // Deferred: calling the database inside the auth callback can stall sign-in.
      if (event === "SIGNED_IN") setTimeout(() => void check(session?.user.id), 0);
    });
    return () => { active = false; data.subscription.unsubscribe(); };
  }, [queryClient]);
  return null;
}
