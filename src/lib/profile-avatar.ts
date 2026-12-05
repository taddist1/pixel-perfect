import { supabase } from "@/integrations/supabase/client";

export async function prepareProfileAvatar(file: File): Promise<Blob> {
  if (!file.type.startsWith("image/") && !/\.(jpe?g|png|webp|gif|heic|heif)$/i.test(file.name)) {
    throw new Error("اختار ملف صورة، ماشي فيديو أو وثيقة.");
  }
  let image: ImageBitmap;
  try {
    image = await createImageBitmap(file);
  } catch {
    throw new Error("تعذر فتح الصورة. جرّب تحفظها بصيغة JPG أو PNG ثم عاود.");
  }
  try {
    const scale = Math.min(1, 1024 / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("تعذر تجهيز الصورة. جرّب متصفح آخر.");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
    if (!blob || blob.size > 5 * 1024 * 1024) throw new Error("الصورة كبيرة بزاف. جرّب صورة أصغر.");
    return blob;
  } finally {
    image.close();
  }
}

export async function uploadProfileAvatar(userId: string, file: File) {
  const image = await prepareProfileAvatar(file);
  const path = `${userId}/avatar-${crypto.randomUUID()}.jpg`;
  const { error: uploadError } = await supabase.storage.from("avatars").upload(path, image, { contentType: "image/jpeg" });
  if (uploadError) throw new Error("تعذر رفع الصورة. تأكد من الاتصال وعاود المحاولة.");
  const { error: saveError } = await supabase.from("profiles")
    .update({ avatar_url: path, updated_at: new Date().toISOString() })
    .eq("id", userId).select("id").single();
  if (saveError) throw new Error("ترفعات الصورة ولكن ما تحفظاتش فالحساب. عاود المحاولة.");
  return { path, preview: URL.createObjectURL(image) };
}