import { beforeEach, describe, expect, it, vi } from "vitest";
import { ToolContext } from "@lovable.dev/mcp-js";
const mocks = vi.hoisted(() => ({ rpc: vi.fn(), insert: vi.fn(), single: vi.fn(), from: vi.fn() }));
vi.mock("./supabase", () => ({ supabaseForUser: () => ({ rpc: mocks.rpc, from: mocks.from }) }));
import { saveAgentDraft, adminArticlesClient, articleDraftSchema } from "./articles";
const userId = "19ccc62c-d8c6-44c2-a951-4aa41e8ef6ad";
const ctx = new ToolContext(undefined);
vi.spyOn(ctx, "isAuthenticated").mockReturnValue(true);
vi.spyOn(ctx, "getUserId").mockReturnValue(userId);
const input = { topic: "تنظيف آلة القهوة", title: "تنظيف آلة القهوة يومياً", seo_title: "تنظيف آلة القهوة", seo_description: "نصائح عملية للعناية بآلة القهوة", content: "## تنظيف يومي\nنظّف آلة القهوة حسب تعليمات الشركة المصنعة وتأكد من سلامة أجزاء الجهاز.", category: "الصيانة" };
beforeEach(() => {
  vi.clearAllMocks();
  mocks.rpc.mockResolvedValue({ data: true, error: null });
  mocks.single.mockResolvedValue({ data: { id: "test-draft", title: input.title, is_published: false }, error: null });
  mocks.insert.mockReturnValue({ select: () => ({ single: mocks.single }) });
  mocks.from.mockReturnValue({ insert: mocks.insert });
});
describe("agent draft permissions and approval", () => {
  it("writes an unpublished draft owned by the verified admin", async () => {
    await saveAgentDraft(input, ctx);
    expect(mocks.rpc).toHaveBeenCalledWith("has_role", { _user_id: userId, _role: "admin" });
    expect(mocks.insert).toHaveBeenCalledWith({ ...input, author_id: userId, is_published: false, slug: null, published_at: null });
  });
  it("rejects a non-admin without writing", async () => {
    mocks.rpc.mockResolvedValue({ data: false, error: null });
    await expect(saveAgentDraft(input, ctx)).rejects.toThrow("للمدير فقط");
    expect(mocks.insert).not.toHaveBeenCalled();
  });
  it("fails closed if the role lookup fails", async () => {
    mocks.rpc.mockResolvedValue({ data: true, error: { message: "offline" } });
    await expect(saveAgentDraft(input, ctx)).rejects.toThrow("صلاحيات");
    expect(mocks.insert).not.toHaveBeenCalled();
  });
  it("rejects an unauthenticated caller", async () => {
    await expect(adminArticlesClient(new ToolContext(undefined))).rejects.toThrow("تسجيل الدخول");
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("never accepts publication or caller identity supplied by the agent", () => {
    expect(articleDraftSchema.safeParse({ ...input, is_published: true }).success).toBe(false);
    expect(articleDraftSchema.safeParse({ ...input, author_id: userId }).success).toBe(false);
  });
  it("does not report success when saving fails", async () => {
    mocks.single.mockResolvedValue({ data: null, error: { message: "offline" } });
    await expect(saveAgentDraft(input, ctx)).rejects.toThrow("تعذر حفظ");
  });
});
