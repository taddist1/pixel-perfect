import { supabase } from "@/integrations/supabase/client";

/** Enforced in the database by reveal_seeker_phone(); shown here only in messages. */
export const DAILY_PHONE_LIMIT = 20;

export type ContactResult =
  | { ok: true; phone: string }
  | { ok: false; reason: "sign_in" | "limit" | "unavailable" | "failed" };

/** Maps the database refusal to the reason shown to the member. */
export function contactFailure(message: string | undefined): Exclude<ContactResult, { ok: true }>["reason"] {
  if (message?.includes("daily_limit")) return "limit";
  if (message?.includes("sign_in_required")) return "sign_in";
  if (message?.includes("phone_unavailable")) return "unavailable";
  return "failed";
}

export const contactMessages = {
  sign_in: "سجّل الدخول باش تتواصل مع هاد الكفاءة.",
  limit: `وصلتي الحد ديال ${DAILY_PHONE_LIMIT} رقم فالنهار. عاود غدا.`,
  unavailable: "هاد الكفاءة ما بقاش الرقم ديالها متاح.",
  failed: "تعذر جلب الرقم. عاود المحاولة.",
} as const;

/** Fetches one talent's number for the signed-in member; there is no bulk read. */
export async function revealSeekerPhone(seekerId: string): Promise<ContactResult> {
  const { data, error } = await supabase.rpc("reveal_seeker_phone", { _seeker_id: seekerId });
  if (error || !data) return { ok: false, reason: error ? contactFailure(error.message) : "unavailable" };
  return { ok: true, phone: data };
}
