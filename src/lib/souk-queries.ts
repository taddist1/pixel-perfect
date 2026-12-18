import { supabase } from "@/integrations/supabase/client";
import { PUBLIC_LISTING_COLUMNS, knownBrands, OTHER_BRAND, type PublicListing, type SellerType, type SoukCondition, type SoukKind } from "@/lib/souk";

export const SOUK_PAGE_SIZE = 24;
export type SoukFilters = {
  kind?: SoukKind | undefined; city?: string | undefined; brand?: string | undefined; min?: number | undefined; max?: number | undefined;
  condition?: SoukCondition | undefined; seller?: SellerType | undefined; q?: string | undefined;
};

const quoted = (value: string) => `"${value.replace(/["\\]/g, "")}"`;

/** Filters run in the database so paging stays correct; newest first with a stable tie-breaker. */
export async function fetchSoukListings(filters: SoukFilters, offset: number) {
  let query = supabase.from("souk_public_listings").select(PUBLIC_LISTING_COLUMNS, { count: "exact" });
  if (filters.kind) query = query.eq("kind", filters.kind);
  if (filters.city) query = query.eq("city", filters.city);
  if (filters.brand === OTHER_BRAND) query = query.not("brand", "in", `(${knownBrands.map(quoted).join(",")})`);
  else if (filters.brand) query = query.eq("brand", filters.brand);
  if (filters.min != null) query = query.gte("price_mad", filters.min);
  if (filters.max != null) query = query.lte("price_mad", filters.max);
  if (filters.condition) query = query.eq("condition", filters.condition);
  if (filters.seller) query = query.eq("seller_type", filters.seller);
  const term = filters.q?.replace(/[,()%*"\\]/g, " ").trim();
  if (term) query = query.or(`brand.ilike.%${term}%,model.ilike.%${term}%`);
  const { data, error, count } = await query
    .order("created_at", { ascending: false }).order("id", { ascending: false })
    .range(offset, offset + SOUK_PAGE_SIZE - 1);
  if (error) throw error;
  return { rows: (data ?? []) as unknown as PublicListing[], count: count ?? 0 };
}

export async function fetchLatestListings(limit: number) {
  const { data, error } = await supabase.from("souk_public_listings").select(PUBLIC_LISTING_COLUMNS)
    .eq("status", "active").order("created_at", { ascending: false }).limit(limit);
  if (error) throw error;
  return (data ?? []) as unknown as PublicListing[];
}

export async function fetchSellerListings(sellerId: string) {
  const { data, error } = await supabase.from("souk_public_listings").select(PUBLIC_LISTING_COLUMNS)
    .eq("owner_id", sellerId).order("created_at", { ascending: false }).limit(60);
  if (error) throw error;
  return (data ?? []) as unknown as PublicListing[];
}
