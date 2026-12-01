import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser } from "../supabase";

const cursorSchema = z.object({ timestamp: z.iso.datetime({ offset: true }), id: z.string().uuid() }).strict();
const cursorFilter = (column: string, cursor: z.infer<typeof cursorSchema>) => {
  const timestamp = new Date(cursor.timestamp).toISOString();
  return `${column}.gt.${timestamp},and(${column}.eq.${timestamp},id.gt.${cursor.id})`;
};

export default defineTool({
  name: "platform_updates",
  title: "مستجدات المنصة",
  description: "Read newly created open jobs, published blog articles and educational videos since an ISO timestamp. For pagination keep since unchanged and pass each stream's next_cursor in after until has_more is false. Reports new records, not all edits or deletions. Scheduling is external.",
  inputSchema: { since: z.iso.datetime({ offset: true }), limit: z.number().int().min(1).max(50).default(20), after: z.object({ jobs: cursorSchema.optional(), articles: cursorSchema.optional(), educational_videos: cursorSchema.optional(), ai_videos: cursorSchema.optional() }).strict().optional() },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ since, limit, after }, ctx) => {
    if (!ctx.isAuthenticated()) throw new ToolError("يجب تسجيل الدخول عبر الاتصال المحمي.");
    const db = supabaseForUser(ctx);
    const queries = [
      db.from("jobs").select("id,title,city,role,created_at").eq("is_filled", false).gte("created_at", since).order("created_at").order("id").limit(limit + 1),
      db.from("article_drafts").select("id,title,category,slug,published_at").eq("is_published", true).gte("published_at", since).order("published_at").order("id").limit(limit + 1),
      db.from("educational_videos").select("id,title,category,description,created_at").eq("is_published", true).gte("created_at", since).order("created_at").order("id").limit(limit + 1),
      db.from("ai_videos").select("id,title,category,description,created_at").eq("is_published", true).eq("status", "ready").gte("created_at", since).order("created_at").order("id").limit(limit + 1),
    ];
    const names = ["jobs", "articles", "educational_videos", "ai_videos"] as const;
    const results = await Promise.all(queries.map((query, i) => {
      const name = names[i];
      const cursor = name ? after?.[name] : undefined;
      return cursor ? query.or(cursorFilter(name === "articles" ? "published_at" : "created_at", cursor)) : query;
    }));
    const streams = results.map((result, i) => {
      if (result.error) throw new ToolError(`تعذر قراءة المستجدات: ${result.error.message}`);
      const rows = (result.data ?? []).slice(0, limit);
      const last = rows.at(-1);
      const timestamp = last && ("published_at" in last ? last.published_at : "created_at" in last ? last.created_at : null);
      return { name: names[i] ?? "", rows, has_more: (result.data?.length ?? 0) > limit, next_cursor: last && timestamp ? { timestamp, id: last.id } : null };
    });
    return { content: [{ type: "text", text: JSON.stringify({ streams }) }] };
  },
});
