import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { authenticatedMediaClient, streamPublicFile } from "@/lib/public-media-delivery";

const querySchema = z.object({
  id: z.string().uuid(),
  index: z.coerce.number().int().min(0).max(100),
});
const scenesSchema = z.array(z.object({ path: z.string().nullish() }).passthrough());

/** Admin previews revalidate the caller and role for every clip request. */
export const Route = createFileRoute("/api/admin/media/ai-video")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const search = new URL(request.url).searchParams;
        const parsed = querySchema.safeParse({ id: search.get("id"), index: search.get("index") });
        if (!parsed.success) return new Response("Not found", { status: 404 });
        const auth = await authenticatedMediaClient(request);
        if (!auth) return new Response("Not found", { status: 404 });
        const { data: isAdmin, error: roleError } = await auth.supabase.rpc("has_role", {
          _user_id: auth.userId,
          _role: "admin",
        });
        if (roleError) return new Response("Unavailable", { status: 500 });
        if (!isAdmin) return new Response("Not found", { status: 404 });
        const { data: video, error } = await auth.supabase
          .from("ai_videos").select("id,scenes")
          .eq("id", parsed.data.id).maybeSingle();
        if (error) return new Response("Unavailable", { status: 500 });
        const scenes = scenesSchema.safeParse(video?.scenes);
        const path = scenes.success ? scenes.data[parsed.data.index]?.path : null;
        if (!video || !path || !path.startsWith(`${video.id}/`) || path.split("/").some((part) => part === "." || part === "..")) {
          return new Response("Not found", { status: 404 });
        }
        return streamPublicFile("ai-videos", path, request);
      },
    },
  },
});
