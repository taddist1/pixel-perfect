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
