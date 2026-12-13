import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

/** Public: temporary playback links, only for uploaded videos that are currently published. */
export const getEducationalVideoUrls = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z.object({ paths: z.array(z.string().min(1).max(300).regex(/^[\w./-]+$/)).max(50) }).parse(d),
  )
  .handler(async ({ data }) => {
    const urls: Record<string, string> = {};
    if (!data.paths.length) return { urls };
    const { createPublicClient, MEDIA_LINK_SECONDS } = await import("./supabase-public.server");
    const { data: rows, error: readError } = await createPublicClient()
      .from("educational_videos").select("video_path").eq("is_published", true).in("video_path", data.paths).limit(50);
    if (readError) throw new Error("تعذر تجهيز روابط الفيديو.");
    const allowed = [...new Set((rows ?? []).map((r) => r.video_path).filter((p): p is string => !!p && data.paths.includes(p)))];
    if (!allowed.length) return { urls };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: signed, error } = await supabaseAdmin.storage
      .from("educational-videos")
      .createSignedUrls(allowed, MEDIA_LINK_SECONDS);
    if (error) throw new Error("تعذر تجهيز روابط الفيديو.");
    (signed ?? []).forEach((s, i) => {
      if (s?.signedUrl) urls[allowed[i]!] = s.signedUrl;
    });
    return { urls };
  });
