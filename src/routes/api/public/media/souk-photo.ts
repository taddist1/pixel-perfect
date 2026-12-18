import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { publicMediaClient, streamPublicFile } from "@/lib/public-media-delivery";
import { listingPhotoName } from "@/lib/souk";

export const Route = createFileRoute("/api/public/media/souk-photo")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const params = new URL(request.url).searchParams;
        const id = z.string().uuid().safeParse(params.get("id"));
        const name = params.get("name");
        if (!id.success || !name) return new Response("Not found", { status: 404 });
        // The visitor-level read succeeds only while the listing is publicly visible.
        const { data: listing, error } = await publicMediaClient()
          .from("souk_public_listings").select("id,owner_id,photos").eq("id", id.data).maybeSingle();
        if (error) return new Response("Unavailable", { status: 500 });
        if (!listing?.owner_id) return new Response("Not found", { status: 404 });
        const path = `${listing.owner_id}/${id.data}/${name}`;
        if (listingPhotoName(listing.owner_id, id.data, path) !== name || !listing.photos?.includes(path)) {
          return new Response("Not found", { status: 404 });
        }
        return streamPublicFile("souk-photos", path, request);
      },
    },
  },
});
