import { defineTool } from "@lovable.dev/mcp-js";
import { blogPostSchema, publishAgentPost } from "../articles";

export default defineTool({
  name: "create_blog_post",
  title: "نشر مقال في المدونة",
  description: "Admin-only: the platform writes an Arabic article from the given title with its own AI and publishes it immediately in the chosen category, with a cover image when possible. Takes one to two minutes. A title that is already published is returned as already_published instead of being written again.",
  inputSchema: blogPostSchema.shape,
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  handler: async (input, ctx) => {
    const post = await publishAgentPost(input, ctx);
    const text = post.already_published
      ? `المقال «${post.title}» منشور من قبل ولم يُكتب مرة ثانية: ${post.url}`
      : `نُشر المقال «${post.title}» في صنف ${post.category}: ${post.url}${post.has_image ? "" : " (بدون صورة غلاف)"}`;
    return { content: [{ type: "text", text }], structuredContent: { post } };
  },
});
