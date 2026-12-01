import { defineTool } from "@lovable.dev/mcp-js";
import { articleDraftSchema, saveAgentDraft } from "../articles";

export default defineTool({
  name: "create_article_draft",
  title: "إعداد مسودة مقال",
  description: "Save an Arabic Markdown article written by the agent as an unpublished draft, for an authenticated admin to review in /admin/articles; never publishes or generates paid media.",
  inputSchema: articleDraftSchema.shape,
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  handler: async (input, ctx) => {
    const draft = await saveAgentDraft(input, ctx);
    return { content: [{ type: "text", text: `حُفظت المسودة «${draft.title}» للمراجعة ولم تُنشر. رقمها: ${draft.id}` }], structuredContent: { draft: { id: draft.id, title: draft.title, is_published: draft.is_published, created_at: draft.created_at } } };
  },
});
