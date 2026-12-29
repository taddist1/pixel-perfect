import { supabase } from "@/integrations/supabase/client";
import type { SoukKind } from "@/lib/souk";
import { NEW_LISTING_COLUMNS, type NewListing } from "@/lib/souk-new";

/** Only active listings of companies with a running subscription come back; the database decides. */
export async function fetchNewListings(kind: SoukKind | undefined) {
  let query = supabase.from("souk_new_public_listings").select(NEW_LISTING_COLUMNS);
  if (kind) query = query.eq("kind", kind);
  const { data, error } = await query.order("created_at", { ascending: false }).order("id", { ascending: false }).limit(200);
  if (error) throw error;
  return (data ?? []) as unknown as NewListing[];
}

/** Counts the press and returns the company's number, or null when it may not be shown. */
export async function requestQuotePhone(listingId: string): Promise<string | null> {
  const { data, error } = await supabase.rpc("request_new_listing_quote", { _id: listingId });
  if (error) throw error;
  return data || null;
}

/** One view per listing per browser session; nothing about the visitor is stored. */
export function recordNewListingView(listingId: string) {
  try {
    const key = `souk_new_view_${listingId}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
  } catch { /* storage blocked: still count the view */ }
  // The request is sent only once it is awaited or chained.
  void supabase.rpc("record_new_listing_view", { _id: listingId }).then(() => undefined);
}
