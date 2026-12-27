import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { createPublicClient } from "@/lib/supabase-public.server";
import { PUBLIC_LISTING_COLUMNS, type PublicListing } from "@/lib/souk";
import { NEW_LISTING_COLUMNS, type NewListing } from "@/lib/souk-new";

/** Visitor-level read of one public listing, used for the detail page and its share tags. */
export const getSoukListing = createServerFn({ method: "GET" })
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data }): Promise<PublicListing | null> => {
    const { data: row, error } = await createPublicClient().from("souk_public_listings")
      .select(PUBLIC_LISTING_COLUMNS).eq("id", data.id).maybeSingle();
    if (error) throw new Error("تعذر تحميل الإعلان.");
    return (row as unknown as PublicListing | null) ?? null;
  });

/** Visitor-level read of one brand-new machine; hidden when its company's subscription is not running. */
export const getNewListing = createServerFn({ method: "GET" })
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data }): Promise<NewListing | null> => {
    const { data: row, error } = await createPublicClient().from("souk_new_public_listings")
      .select(NEW_LISTING_COLUMNS).eq("id", data.id).maybeSingle();
    if (error) throw new Error("تعذر تحميل الإعلان.");
    return (row as unknown as NewListing | null) ?? null;
  });
