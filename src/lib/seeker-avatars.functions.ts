import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";

/** Only the current photo of a publicly visible seeker may be served. */
export const getSeekerAvatarUrls = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ ids: z.array(z.string().uuid()).max(50) }).parse(input))
  .handler(async ({ data }) => {
    const urls: Record<string, string> = {};
    if (!data.ids.length) return { urls };
    const key = process.env['SUPABASE_PUBLISHABLE_KEY'];
    const url = process.env['SUPABASE_URL'];
    if (!key || !url) throw new Error("تعذر تجهيز صور الكفاءات.");
    const publicClient = createClient<Database>(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      } },
    });
    const { data: profiles, error } = await publicClient.from("public_seekers")
      .select("id,avatar_url").in("id", data.ids).limit(50);
    if (error) throw new Error("تعذر تجهيز صور الكفاءات.");
    const photos = (profiles ?? []).filter((profile): profile is { id: string; avatar_url: string } =>
      typeof profile.id === "string" && typeof profile.avatar_url === "string" &&
      profile.avatar_url.startsWith(`${profile.id}/`) &&
      !profile.avatar_url.split("/").some((part) => part === ".." || part === "."));
    if (!photos.length) return { urls };
    for (const photo of photos) {
      urls[photo.id] = `/api/public/media/seeker-avatar?id=${encodeURIComponent(photo.id)}`;
    }
    return { urls };
  });