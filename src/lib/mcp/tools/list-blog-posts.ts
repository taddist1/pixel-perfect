import { SITE } from "@/lib/site";
import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser } from "../supabase";
import { STATIC_BLOG_POSTS } from "../../article-titles";

export default defineTool({
  name: "list_blog_posts",
  title: "مقالات المدونة المنشورة",
  description: "List the published blog articles (title, category, publication date, link), newest first, to avoid duplicate topics and continue from the latest article. Read-only.",
  inputSchema: { limit: z.number().int().min(1).max(200).default(100) },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ limit }, ctx) => {
    const { data, error } = await supabaseForUser(ctx).from("article_drafts")
      .select("title,category,published_at,slug").eq("is_published", true)
      .order("published_at", { ascending: false }).limit(limit);
    if (error) throw new ToolError(`تعذر قراءة المقالات: ${error.message}`);
    const posts = [
      ...(data ?? []).map((p) => ({ title: p.title as string, category: p.category as string, date: p.published_at as string | null, url: `${SITE}/blog/${p.slug}` })),
      ...STATIC_BLOG_POSTS.map((p) => ({ title: p.title, category: p.category, date: p.date, url: `${SITE}/blog/${p.slug}` })),
    ];
    return { content: [{ type: "text", text: JSON.stringify(posts) }], structuredContent: { posts } };
  },
});
