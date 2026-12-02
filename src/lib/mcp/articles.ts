import { ToolError, type ToolContext } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser } from "./supabase";

export const articleDraftSchema = z.object({
  topic: z.string().trim().min(5).max(300),
  title: z.string().trim().min(3).max(200),
  seo_title: z.string().trim().min(3).max(200),
  seo_description: z.string().trim().min(10).max(500),
  content: z.string().trim().min(50).max(50000).describe("Arabic Markdown article written by the agent; no raw HTML."),
  category: z.enum(["القهوة", "الصيانة", "التسيير", "الخدمة", "التكوين"]),
}).strict();

export async function adminArticlesClient(ctx: ToolContext) {
  const userId = ctx.getUserId();
  if (!ctx.isAuthenticated() || !userId) throw new ToolError("يجب تسجيل الدخول عبر الاتصال المحمي.");
  const db = supabaseForUser(ctx);
  const { data, error } = await db.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (error) throw new ToolError("تعذر التحقق من صلاحيات المدير.");
  if (data !== true) throw new ToolError("إدارة المسودات متاحة للمدير فقط.");
  return { db, userId };
}

export async function saveAgentDraft(input: unknown, ctx: ToolContext) {
  const draft = articleDraftSchema.parse(input);
  const { db, userId } = await adminArticlesClient(ctx);
  const { data, error } = await db.from("article_drafts").insert({
    ...draft, author_id: userId, is_published: false, slug: null, published_at: null,
  }).select("id,title,is_published,created_at").single();
  if (error) throw new ToolError(`تعذر حفظ المسودة: ${error.message}`);
  if (!data) throw new ToolError("لم يتم تأكيد حفظ المسودة.");
  return data;
}

export const BLOG_CATEGORIES = ["القهوة", "الصيانة", "التسيير", "الخدمة", "التكوين"] as const;
export const blogPostSchema = z.object({
  title: z.string().trim().min(5).max(200).describe("Arabic article title; the platform writes the article from it."),
  category: z.enum(BLOG_CATEGORIES),
}).strict();

/** Placeholder body of a row reserved while the article is being written. */
export const PENDING_CONTENT = "⏳ المقال قيد الكتابة…";
const RESERVATION_MS = 10 * 60 * 1000;
const SITE = "https://kahwaty.online";

type PostRow = { id: string; title: string; category: string; slug: string | null; is_published: boolean; content: string; created_at: string; published_at: string | null };

/**
 * Admin-only: writes an article from its title with the platform AI and publishes it.
 * A row is reserved first so a retried call never publishes the same title twice.
 */
export async function publishAgentPost(input: unknown, ctx: ToolContext) {
  const { title, category } = blogPostSchema.parse(input);
  const { db, userId } = await adminArticlesClient(ctx);

  const { data: found, error: findErr } = await db.from("article_drafts")
    .select("id,title,category,slug,is_published,content,created_at,published_at")
    .eq("topic", title).order("created_at", { ascending: false }).limit(5);
  if (findErr) throw new ToolError(`تعذر التحقق من المقالات الموجودة: ${findErr.message}`);
  const rows = (found ?? []) as PostRow[];
  const published = rows.find((r) => r.is_published);
  if (published) return toPost(published, true, false);
  const pending = rows.find((r) => r.content === PENDING_CONTENT);
  if (pending && Date.now() - new Date(pending.created_at).getTime() < RESERVATION_MS) {
    throw new ToolError("هذا المقال قيد الكتابة حالياً. تحقق بعد دقائق عبر list_blog_posts ولا تعد إنشاءه.");
  }

  let id = pending?.id;
  if (id) {
    const { error } = await db.from("article_drafts").update({ created_at: new Date().toISOString(), category }).eq("id", id);
    if (error) throw new ToolError(`تعذر حجز المقال: ${error.message}`);
  } else {
    const { data, error } = await db.from("article_drafts").insert({
      topic: title, title, seo_title: title.slice(0, 70), seo_description: "", content: PENDING_CONTENT,
      category, author_id: userId, is_published: false, slug: null, published_at: null,
    }).select("id").single();
    if (error || !data) throw new ToolError(`تعذر حجز المقال: ${error?.message ?? "لا تأكيد"}`);
    id = (data as { id: string }).id;
  }

  const ai = await import("../article-ai.server");
  let draft: Awaited<ReturnType<typeof ai.generateArticleDraft>>;
  try {
    draft = await ai.generateArticleDraft(title);
  } catch (e) {
    await db.from("article_drafts").delete().eq("id", id);
    throw new ToolError(`لم يُنشر المقال: ${e instanceof Error ? e.message : "تعذرت كتابة المقال."}`);
  }

  const slug = `m-${id.slice(0, 8)}`;
  const published_at = new Date().toISOString();
  const { error: pubErr } = await db.from("article_drafts").update({
    title, seo_title: draft.seo_title, seo_description: draft.seo_description, content: draft.content,
    category, is_published: true, slug, published_at,
  }).eq("id", id);
  if (pubErr) {
    await db.from("article_drafts").delete().eq("id", id);
    throw new ToolError(`لم يُنشر المقال: ${pubErr.message}`);
  }

  // Cover image: best effort — the article is already live without it.
  let hasImage = false;
  try {
    const b64 = await ai.generateArticleImage(title, title);
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const path = `${id}.jpg`;
    const { error: upErr } = await db.storage.from("article-images").upload(path, bytes, { contentType: "image/jpeg", upsert: true });
    if (upErr) throw upErr;
    const { error: updErr } = await db.from("article_drafts").update({ image_path: path }).eq("id", id);
    if (updErr) throw updErr;
    hasImage = true;
  } catch {
    hasImage = false;
  }

  return toPost({ id, title, category, slug, published_at }, false, hasImage);
}

function toPost(r: Pick<PostRow, "id" | "title" | "category" | "slug" | "published_at">, alreadyPublished: boolean, hasImage: boolean) {
  return {
    id: r.id, title: r.title, category: r.category, published_at: r.published_at,
    url: r.slug ? `${SITE}/blog/${r.slug}` : null, already_published: alreadyPublished, has_image: hasImage,
  };
}
