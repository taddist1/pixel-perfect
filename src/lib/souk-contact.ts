import { supabase } from "@/integrations/supabase/client";
import { contactFailure, type ContactResult } from "@/lib/seeker-contact";

/** Enforced in the database by reveal_listing_phone(); shown here only in messages. */
export const DAILY_SELLER_LIMIT = 20;

export const sellerContactMessages = {
  sign_in: "سجّل الدخول باش تتواصل مع البائع.",
  limit: `وصلتي الحد ديال ${DAILY_SELLER_LIMIT} بائع فالنهار. عاود غدا.`,
  unavailable: "هاد الإعلان ما بقاش متاح للتواصل.",
  failed: "تعذر جلب الرقم. عاود المحاولة.",
} as const;

/** Fetches one seller's number for the signed-in member; there is no bulk read. */
export async function revealListingPhone(listingId: string): Promise<ContactResult> {
  const { data, error } = await supabase.rpc("reveal_listing_phone", { _listing_id: listingId });
  if (error || !data) return { ok: false, reason: error ? contactFailure(error.message) : "unavailable" };
  return { ok: true, phone: data };
}
