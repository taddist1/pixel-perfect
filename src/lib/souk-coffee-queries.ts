import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { COFFEE_PRODUCT_COLUMNS, isCoffeePhoto, type CoffeeKind, type CoffeeProduct } from "@/lib/souk-coffee";
import { getCoffeePhotoLinks } from "@/lib/souk-coffee.functions";

export type CoffeeAccess = "loading" | "guest" | "denied" | "allowed";

/** Asks the database whether this account may open the coffee section; guests are never asked. */
export function useCoffeeAccess(): CoffeeAccess {
  const [access, setAccess] = useState<CoffeeAccess>("loading");
  useEffect(() => {
    let active = true;
    async function check(signedIn: boolean) {
      if (!signedIn) { if (active) setAccess("guest"); return; }
      const { data, error } = await supabase.rpc("can_see_coffee_products");
      if (active) setAccess(!error && data ? "allowed" : "denied");
    }
    void supabase.auth.getSession().then(({ data }) => check(!!data.session));
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT") setTimeout(() => void check(!!session), 0);
    });
    return () => { active = false; data.subscription.unsubscribe(); };
  }, []);
  return access;
}

export type CoffeeFilters = { kind?: CoffeeKind | undefined; city?: string | undefined };

/** Only what the signed-in account may see comes back; the database owns profession, activity and subscription. */
export async function fetchCoffeeProducts(filters: CoffeeFilters) {
  let query = supabase.from("souk_coffee_public_products").select(COFFEE_PRODUCT_COLUMNS);
  if (filters.kind) query = query.eq("kind", filters.kind);
  if (filters.city) query = query.eq("company_city", filters.city);
  const { data, error } = await query.order("created_at", { ascending: false }).order("id", { ascending: false }).limit(200);
  if (error) throw error;
  const rows = (data ?? []) as unknown as CoffeeProduct[];
  const thumbs = await coffeePhotoUrls(rows.flatMap((row) => row.photos.filter((path) => isCoffeePhoto(row.id, path)).slice(0, 1)));
  return { rows, thumbs };
}

export async function fetchCoffeeProduct(id: string) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return null;
  const { data, error } = await supabase.from("souk_coffee_public_products").select(COFFEE_PRODUCT_COLUMNS).eq("id", id).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const product = data as unknown as CoffeeProduct;
  const urls = await coffeePhotoUrls(product.photos.filter((path) => isCoffeePhoto(product.id, path)));
  return { product, photos: product.photos.flatMap((path) => (urls[path] ? [urls[path]] : [])) };
}

/** Short-lived private links; the server hands them only to accounts that can read the product. */
export async function coffeePhotoUrls(paths: string[]): Promise<Record<string, string>> {
  if (!paths.length) return {};
  try {
    return (await getCoffeePhotoLinks({ data: { paths } })).urls;
  } catch {
    return {};
  }
}

/** Counts the press and returns the company's number, or null when it may not be shown. */
export async function requestCoffeeQuotePhone(productId: string): Promise<string | null> {
  const { data, error } = await supabase.rpc("request_coffee_product_quote", { _id: productId });
  if (error) throw error;
  return data || null;
}

/** One view per product per browser session; nothing about the viewer is stored. */
export function recordCoffeeProductView(productId: string) {
  try {
    const key = `souk_coffee_view_${productId}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
  } catch { /* storage blocked: still count the view */ }
  // The request is sent only once it is awaited or chained.
  void supabase.rpc("record_coffee_product_view", { _id: productId }).then(() => undefined);
}
