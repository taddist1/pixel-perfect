import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { publicMediaClient, streamPublicFile } from "@/lib/public-media-delivery";

const pathSchema = z.string().min(1).max(300).regex(/^[\w./-]+$/);

export const Route = createFileRoute("/api/public/media/educational-video")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const parsed = pathSchema.safeParse(new URL(request.url).searchParams.get("path"));
        if (!parsed.success || parsed.data.split("/").some((part) => part === "." || part === "..")) {
          return new Response("Not found", { status: 404 });
        }
        const { data: row, error } = await publicMediaClient()
          .from("educational_videos").select("video_path")
          .eq("is_published", true).eq("video_path", parsed.data).maybeSingle();
        if (error) return new Response("Unavailable", { status: 500 });
        if (!row?.video_path) return new Response("Not found", { status: 404 });
        return streamPublicFile("educational-videos", row.video_path, request);
      },
    },
  },
});
