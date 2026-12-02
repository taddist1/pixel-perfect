import { beforeEach, describe, expect, it, vi } from "vitest";
import { ToolContext } from "@lovable.dev/mcp-js";

type Result = { data: unknown; error: { message: string } | null };
const state = vi.hoisted(() => ({ queue: [] as unknown[], calls: [] as { op: string; arg: unknown }[], isAdmin: true as boolean }));
const ai = vi.hoisted(() => ({ generateArticleDraft: vi.fn(), generateArticleImage: vi.fn() }));

function builder(result: Result) {
  const b: Record<string, unknown> = {};
  for (const m of ["select", "eq", "order", "limit"]) b[m] = () => b;
  for (const op of ["insert", "update", "delete"]) b[op] = (arg: unknown) => { state.calls.push({ op, arg }); return b; };
  b["single"] = () => Promise.resolve(result);
  b["then"] = (ok: (r: Result) => unknown, bad: (e: unknown) => unknown) => Promise.resolve(result).then(ok, bad);
  return b;
}
vi.mock("./supabase", () => ({
  supabaseForUser: () => ({
    rpc: () => Promise.resolve({ data: state.isAdmin, error: null }),
    from: () => builder((state.queue.shift() as Result | undefined) ?? { data: null, error: null }),
    storage: { from: () => ({ upload: () => Promise.resolve({ error: null }) }) },
  }),
}));
vi.mock("../article-ai.server", () => ai);
import { publishAgentPost, blogPostSchema, PENDING_CONTENT } from "./articles";

const ctx = new ToolContext(undefined);
vi.spyOn(ctx, "isAuthenticated").mockReturnValue(true);
vi.spyOn(ctx, "getUserId").mockReturnValue("19ccc62c-d8c6-44c2-a951-4aa41e8ef6ad");
const input = { title: "كيفاش تختار البن المناسب", category: "القهوة" };
const id = "abcdef12-0000-4000-8000-000000000000";

beforeEach(() => {
  state.queue = []; state.calls = []; state.isAdmin = true;
  ai.generateArticleDraft.mockReset().mockResolvedValue({ title: "x", seo_title: "seo", seo_description: "وصف", content: "## نص المقال" });
  ai.generateArticleImage.mockReset().mockRejectedValue(new Error("no image"));
});

describe("agent publishing", () => {
  it("writes the article from the title and publishes it in the chosen category", async () => {
    state.queue = [{ data: [], error: null }, { data: { id }, error: null }];
    const post = await publishAgentPost(input, ctx);
    expect(ai.generateArticleDraft).toHaveBeenCalledWith(input.title);
    const update = state.calls.find((c) => c.op === "update")?.arg as Record<string, unknown>;
    expect(update).toMatchObject({ title: input.title, category: "القهوة", is_published: true, slug: "m-abcdef12", content: "## نص المقال" });
    expect(post).toMatchObject({ url: "https://kahwaty.online/blog/m-abcdef12", already_published: false, has_image: false });
  });
  it("does not write a title that is already published again", async () => {
    state.queue = [{ data: [{ id, title: input.title, category: "القهوة", slug: "m-abcdef12", is_published: true, content: "c", created_at: new Date().toISOString(), published_at: "2026-12-01T08:00:00Z" }], error: null }];
    const post = await publishAgentPost(input, ctx);
    expect(post.already_published).toBe(true);
    expect(ai.generateArticleDraft).not.toHaveBeenCalled();
    expect(state.calls).toEqual([]);
  });
  it("refuses a second call while the same title is still being written", async () => {
    state.queue = [{ data: [{ id, title: input.title, category: "القهوة", slug: null, is_published: false, content: PENDING_CONTENT, created_at: new Date().toISOString(), published_at: null }], error: null }];
    await expect(publishAgentPost(input, ctx)).rejects.toThrow("قيد الكتابة");
    expect(ai.generateArticleDraft).not.toHaveBeenCalled();
  });
  it("publishes nothing and removes the reservation when writing fails", async () => {
    state.queue = [{ data: [], error: null }, { data: { id }, error: null }];
    ai.generateArticleDraft.mockRejectedValue(new Error("رصيد الذكاء الاصطناعي سالا."));
    await expect(publishAgentPost(input, ctx)).rejects.toThrow("لم يُنشر");
    expect(state.calls.map((c) => c.op)).toEqual(["insert", "delete"]);
  });
  it("rejects a non-admin before writing or generating anything", async () => {
    state.isAdmin = false;
    await expect(publishAgentPost(input, ctx)).rejects.toThrow("للمدير فقط");
    expect(ai.generateArticleDraft).not.toHaveBeenCalled();
    expect(state.calls).toEqual([]);
  });
  it("accepts only the five blog categories", () => {
    expect(blogPostSchema.safeParse({ ...input, category: "أخبار" }).success).toBe(false);
    expect(blogPostSchema.safeParse({ ...input, category: "التسيير" }).success).toBe(true);
  });
});
