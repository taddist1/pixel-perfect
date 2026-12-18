import { supabase } from "@/integrations/supabase/client";
import { prepareProfileAvatar } from "@/lib/profile-avatar";

const BUCKET = "souk-photos";

/** Resizes in the browser, then stores the photo in the seller's folder for this listing. */
export async function uploadListingPhoto(ownerId: string, listingId: string, file: File) {
  const image = await prepareProfileAvatar(file);
  const path = `${ownerId}/${listingId}/photo-${crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, image, { contentType: "image/jpeg" });
  if (error) throw new Error("تعذر رفع التصويرة. تأكد من الاتصال وعاود المحاولة.");
  return { path, preview: URL.createObjectURL(image) };
}

export async function removeListingPhotos(paths: string[]) {
  if (paths.length) await supabase.storage.from(BUCKET).remove(paths);
}

/** Short-lived links for the seller's or an admin's own management screens only. */
export async function managedPhotoUrls(paths: string[]): Promise<Record<string, string>> {
  const urls: Record<string, string> = {};
  for (let offset = 0; offset < paths.length; offset += 100) {
    const { data } = await supabase.storage.from(BUCKET).createSignedUrls(paths.slice(offset, offset + 100), 3600);
    for (const item of data ?? []) if (item.path && item.signedUrl) urls[item.path] = item.signedUrl;
  }
  return urls;
}
