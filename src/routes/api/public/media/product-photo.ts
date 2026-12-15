import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { publicMediaClient, streamPublicFile } from "@/lib/public-media-delivery";
import { productPhotoName } from "@/lib/product-photos";

export const Route = createFileRoute("/api/public/media/product-photo")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const params = new URL(request.url).searchParams;
        const id = z.string().uuid().safeParse(params.get("id"));
        const name = params.get("name");
        if (!id.success || !name) return new Response("Not found", { status: 404 });
        const path = `${id.data}/${name}`;
        if (productPhotoName(id.data, path) !== name) return new Response("Not found", { status: 404 });
        const { data: profile, error } = await publicMediaClient()
          .from("public_seekers").select("id,product_photos").eq("id", id.data).maybeSingle();
        if (error) return new Response("Unavailable", { status: 500 });
        if (!profile?.product_photos?.includes(path)) return new Response("Not found", { status: 404 });
        return streamPublicFile("avatars", path, request);
      },
    },
  },
});
