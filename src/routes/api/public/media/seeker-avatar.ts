import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { publicMediaClient, streamPublicFile } from "@/lib/public-media-delivery";

export const Route = createFileRoute("/api/public/media/seeker-avatar")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const parsed = z.string().uuid().safeParse(new URL(request.url).searchParams.get("id"));
        if (!parsed.success) return new Response("Not found", { status: 404 });
        const { data: profile, error } = await publicMediaClient()
          .from("public_seekers").select("id,avatar_url").eq("id", parsed.data).maybeSingle();
        if (error) return new Response("Unavailable", { status: 500 });
        const path = profile?.avatar_url;
        if (!profile || !path || !path.startsWith(`${profile.id}/`) || path.split("/").some((part) => part === "." || part === "..")) {
          return new Response("Not found", { status: 404 });
        }
        return streamPublicFile("avatars", path, request);
      },
    },
  },
});
