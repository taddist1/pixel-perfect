import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const generateDraft = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ topic: z.string().trim().min(5).max(300) }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!isAdmin) throw new Error("هاد الميزة خاصة بالمسؤولين.");
    const { generateArticleDraft } = await import("./article-ai.server");
    const draft = await generateArticleDraft(data.topic, getRequest().signal);
    const { data: row, error } = await context.supabase
      .from("article_drafts")
      .insert({ topic: data.topic, ...draft })
      .select()
      .single();
    if (error) throw new Error("تولّدات المسودة ولكن ما تسجلاتش: " + error.message);
    // Cover image: best effort — the draft stays usable without it.
    let imagePath: string | null = null;
    try {
      const { generateArticleImage } = await import("./article-ai.server");
      const b64 = await generateArticleImage(draft.title, data.topic);
      const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      imagePath = `${row.id}.jpg`;
      const { error: upErr } = await context.supabase.storage
        .from("article-images")
        .upload(imagePath, bytes, { contentType: "image/jpeg", upsert: true });
      if (upErr) throw upErr;
      const { error: updErr } = await context.supabase.from("article_drafts").update({ image_path: imagePath }).eq("id", row.id);
      if (updErr) throw updErr;
    } catch {
      imagePath = null;
    }
    return { ...row, image_path: imagePath };
  });

/** Public: image routes recheck publication again on every media request. */
export const getArticleImageUrls = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z.object({ paths: z.array(z.string().min(1).max(300).regex(/^[\w./-]+$/)).max(50) }).parse(d),
  )
  .handler(async ({ data }) => {
    const urls: Record<string, string> = {};
    if (!data.paths.length) return { urls };
    const { createPublicClient } = await import("./supabase-public.server");
    const { data: rows, error: readError } = await createPublicClient()
      .from("article_drafts").select("image_path").eq("is_published", true).in("image_path", data.paths).limit(50);
    if (readError) throw new Error("تعذر تجهيز روابط الصور.");
    const allowed = [...new Set((rows ?? []).map((r) => r.image_path).filter((p): p is string => !!p && data.paths.includes(p)))];
    if (!allowed.length) return { urls };
    for (const path of allowed) {
      urls[path] = `/api/public/media/article-image?path=${encodeURIComponent(path)}`;
    }
    return { urls };
  });

/** Admin draft images are returned as data, never as reusable storage links. */
export const getAdminArticleImageUrls = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ paths: z.array(z.string().min(1).max(300).regex(/^[\w./-]+$/)).max(50) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!isAdmin) throw new Error("هاد الميزة خاصة بالمسؤولين.");
    const urls: Record<string, string> = {};
    if (!data.paths.length) return { urls };
    const { data: rows, error: readError } = await context.supabase
      .from("article_drafts").select("image_path").in("image_path", data.paths).limit(50);
    if (readError) throw new Error("تعذر تجهيز صور المسودات.");
    const allowed = [...new Set((rows ?? []).map((row) => row.image_path)
      .filter((path): path is string => !!path && data.paths.includes(path)))];
    for (const path of allowed) {
      const { data: file, error } = await context.supabase.storage.from("article-images").download(path);
      if (error || !file) throw new Error("تعذر تجهيز صور المسودات.");
      const contentType = ["image/jpeg", "image/png", "image/webp"].includes(file.type) ? file.type : "image/jpeg";
      urls[path] = `data:${contentType};base64,${Buffer.from(await file.arrayBuffer()).toString("base64")}`;
    }
    return { urls };
  });

export const setDraftPublished = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid(), publish: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!isAdmin) throw new Error("هاد الميزة خاصة بالمسؤولين.");
    const patch = data.publish
      ? { is_published: true, slug: `m-${data.id.slice(0, 8)}`, published_at: new Date().toISOString() }
      : { is_published: false, slug: null, published_at: null };
    const { error } = await context.supabase.from("article_drafts").update(patch).eq("id", data.id);
    if (error) throw new Error("ما تبدلاتش حالة النشر: " + error.message);
    return { ok: true };
  });
