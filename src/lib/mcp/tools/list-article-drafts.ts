import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { adminArticlesClient } from "../articles";

export default defineTool({
  name: "list_article_drafts",
  title: "مراجعة مسودات المدونة",
  description: "Admin-only: list recent article summaries to avoid duplicates, or read one article's Markdown by id for review; does not publish or modify articles.",
  inputSchema: { id: z.string().uuid().optional(), limit: z.number().int().min(1).max(50).default(20) },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ id, limit }, ctx) => {
    const { db } = await adminArticlesClient(ctx);
    let query = db.from("article_drafts").select(id ? "id,title,topic,category,content,seo_title,seo_description,is_published,created_at" : "id,title,topic,category,is_published,created_at").order("created_at", { ascending: false }).limit(id ? 1 : limit);
    if (id) query = query.eq("id", id);
    const { data, error } = await query;
    if (error) throw new ToolError(`تعذر قراءة المسودات: ${error.message}`);
    return { content: [{ type: "text", text: JSON.stringify(data ?? []) }] };
  },
});
