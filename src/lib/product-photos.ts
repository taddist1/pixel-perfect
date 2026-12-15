import { supabase } from "@/integrations/supabase/client";
import { prepareProfileAvatar } from "@/lib/profile-avatar";

export const MAX_PRODUCT_PHOTOS = 6;
const PHOTO_NAME = /^product-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$/;

/** A product photo is only ever served from its owner's folder. */
export function productPhotoName(profileId: string, path: string): string | null {
  const prefix = `${profileId}/`;
  if (!path.startsWith(prefix)) return null;
  const name = path.slice(prefix.length);
  return PHOTO_NAME.test(name) ? name : null;
}

export function productPhotoUrls(profileId: string | null | undefined, photos: string[] | null | undefined) {
  if (!profileId) return [];
  return (photos ?? []).slice(0, MAX_PRODUCT_PHOTOS).flatMap((path) => {
    const name = productPhotoName(profileId, path);
    return name ? [{ path, url: `/api/public/media/product-photo?id=${encodeURIComponent(profileId)}&name=${encodeURIComponent(name)}` }] : [];
  });
}

export function canAddProductPhoto(photos: string[]) {
  return photos.length < MAX_PRODUCT_PHOTOS;
}

async function savePhotos(userId: string, photos: string[]) {
  const { error } = await supabase.from("profiles")
    .update({ product_photos: photos, updated_at: new Date().toISOString() })
    .eq("id", userId).select("id").single();
  return error;
}

export async function addProductPhoto(userId: string, file: File, current: string[]) {
  if (!canAddProductPhoto(current)) throw new Error(`أقصى عدد هو ${MAX_PRODUCT_PHOTOS} صور. حذف صورة باش تزيد أخرى.`);
  const image = await prepareProfileAvatar(file);
  const path = `${userId}/product-${crypto.randomUUID()}.jpg`;
  const { error: uploadError } = await supabase.storage.from("avatars").upload(path, image, { contentType: "image/jpeg" });
  if (uploadError) throw new Error("تعذر رفع الصورة. تأكد من الاتصال وعاود المحاولة.");
  const photos = [...current, path];
  if (await savePhotos(userId, photos)) {
    await supabase.storage.from("avatars").remove([path]);
    throw new Error("ترفعات الصورة ولكن ما تحفظاتش فالملف. عاود المحاولة.");
  }
  return photos;
}

export async function removeProductPhoto(userId: string, path: string, current: string[]) {
  const photos = current.filter((item) => item !== path);
  if (await savePhotos(userId, photos)) throw new Error("تعذر حذف الصورة. عاود المحاولة.");
  if (productPhotoName(userId, path)) await supabase.storage.from("avatars").remove([path]);
  return photos;
}
