import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

/** Public: playback routes recheck publication again on every media request. */
export const getEducationalVideoUrls = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z.object({ paths: z.array(z.string().min(1).max(300).regex(/^[\w./-]+$/)).max(50) }).parse(d),
  )
  .handler(async ({ data }) => {
    const urls: Record<string, string> = {};
    if (!data.paths.length) return { urls };
    const { createPublicClient } = await import("./supabase-public.server");
    const { data: rows, error: readError } = await createPublicClient()
      .from("educational_videos").select("video_path").eq("is_published", true).in("video_path", data.paths).limit(50);
    if (readError) throw new Error("تعذر تجهيز روابط الفيديو.");
    const allowed = [...new Set((rows ?? []).map((r) => r.video_path).filter((p): p is string => !!p && data.paths.includes(p)))];
    if (!allowed.length) return { urls };
    for (const path of allowed) {
      urls[path] = `/api/public/media/educational-video?path=${encodeURIComponent(path)}`;
    }
    return { urls };
  });
