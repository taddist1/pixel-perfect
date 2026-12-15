import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { publicMediaClient, streamPublicFile } from "@/lib/public-media-delivery";

const pathSchema = z.string().min(1).max(300).regex(/^[\w./-]+$/);

export const Route = createFileRoute("/api/public/media/article-image")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const parsed = pathSchema.safeParse(new URL(request.url).searchParams.get("path"));
        if (!parsed.success || parsed.data.split("/").some((part) => part === "." || part === "..")) {
          return new Response("Not found", { status: 404 });
        }
        const { data: row, error } = await publicMediaClient()
          .from("article_drafts").select("image_path")
          .eq("is_published", true).eq("image_path", parsed.data).maybeSingle();
        if (error) return new Response("Unavailable", { status: 500 });
        if (!row?.image_path) return new Response("Not found", { status: 404 });
        return streamPublicFile("article-images", row.image_path, request);
      },
    },
  },
});
