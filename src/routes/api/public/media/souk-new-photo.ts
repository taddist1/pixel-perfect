import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { publicMediaClient, streamPublicFile } from "@/lib/public-media-delivery";
import { listingPhotoName } from "@/lib/souk";
import { NEW_PHOTO_OWNER } from "@/lib/souk-new";

export const Route = createFileRoute("/api/public/media/souk-new-photo")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const params = new URL(request.url).searchParams;
        const id = z.string().uuid().safeParse(params.get("id"));
        const name = params.get("name");
        if (!id.success || !name) return new Response("Not found", { status: 404 });
        // The visitor-level read succeeds only while the listing is active and its company is subscribed.
        const { data: listing, error } = await publicMediaClient()
          .from("souk_new_public_listings").select("id,photos").eq("id", id.data).maybeSingle();
        if (error) return new Response("Unavailable", { status: 500 });
        if (!listing) return new Response("Not found", { status: 404 });
        const path = `${NEW_PHOTO_OWNER}/${id.data}/${name}`;
        if (listingPhotoName(NEW_PHOTO_OWNER, id.data, path) !== name || !listing.photos?.includes(path)) {
          return new Response("Not found", { status: 404 });
        }
        return streamPublicFile("souk-photos", path, request);
      },
    },
  },
});
