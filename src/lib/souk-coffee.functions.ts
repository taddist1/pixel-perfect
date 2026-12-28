import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { isCoffeePhoto } from "@/lib/souk-coffee";

const input = z.object({ paths: z.array(z.string().max(200)).max(200) });

/**
 * Short-lived links for coffee product photos. The product is read as the caller, so only
 * distributors, technicians and admins get a link, and only for photos of a product they can see.
 */
export const getCoffeePhotoLinks = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => input.parse(data))
  .handler(async ({ data, context }): Promise<{ urls: Record<string, string> }> => {
    const wanted = new Map<string, string[]>();
    for (const path of new Set(data.paths)) {
      const id = path.split("/")[1] ?? "";
      if (!isCoffeePhoto(id, path)) continue;
      wanted.set(id, [...(wanted.get(id) ?? []), path]);
    }
    const ids = [...wanted.keys()];
    const allowed: string[] = [];
    for (let offset = 0; offset < ids.length; offset += 100) {
      const { data: rows, error } = await context.supabase.from("souk_coffee_public_products")
        .select("id,photos").in("id", ids.slice(offset, offset + 100));
      if (error) throw new Error("تعذر تحميل التصاور.");
      for (const row of rows ?? []) {
        if (!row.id) continue;
        for (const path of wanted.get(row.id) ?? []) if (row.photos?.includes(path)) allowed.push(path);
      }
    }
    const urls: Record<string, string> = {};
    if (!allowed.length) return { urls };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    for (let offset = 0; offset < allowed.length; offset += 100) {
      const { data: signed } = await supabaseAdmin.storage.from("souk-photos").createSignedUrls(allowed.slice(offset, offset + 100), 3600);
      for (const item of signed ?? []) if (item.path && item.signedUrl) urls[item.path] = item.signedUrl;
    }
    return { urls };
  });
