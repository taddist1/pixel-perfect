import { beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  publicLimit: vi.fn(),
  publicEq: vi.fn(),
  adminRpc: vi.fn(),
  adminLimit: vi.fn(),
  adminIn: vi.fn(),
  download: vi.fn(),
  context: {},
}));

vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    const builder = {
      middleware: () => builder,
      inputValidator: (validate: (input: unknown) => unknown) => ({
        handler: (handler: (input: unknown) => unknown) => (input: { data: unknown }) =>
          handler({ data: validate(input.data), context: mocks.context }),
      }),
    };
    return builder;
  },
}));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/lib/supabase-public.server", () => ({
  createPublicClient: () => ({ from: () => ({ select: () => ({ eq: mocks.publicEq }) }) }),
}));

import { getAdminArticleImageUrls, getArticleImageUrls } from "@/lib/articles.functions";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.publicEq.mockReturnValue({ in: () => ({ limit: mocks.publicLimit }) });
  mocks.publicLimit.mockResolvedValue({ data: [{ image_path: "public.jpg" }], error: null });
  mocks.adminRpc.mockResolvedValue({ data: true });
  mocks.adminIn.mockReturnValue({ limit: mocks.adminLimit });
  mocks.adminLimit.mockResolvedValue({ data: [{ image_path: "draft.jpg" }], error: null });
  mocks.download.mockResolvedValue({ data: {
    type: "image/jpeg",
    arrayBuffer: async () => Uint8Array.from([1, 2, 3]).buffer,
  }, error: null });
  mocks.context = {
    userId: "admin-id",
    supabase: {
      rpc: mocks.adminRpc,
      from: () => ({ select: () => ({ in: mocks.adminIn }) }),
      storage: { from: () => ({ download: mocks.download }) },
    },
  };
});

it("uses a rechecked public route only for a published article image", async () => {
  const result = await getArticleImageUrls({ data: { paths: ["public.jpg", "draft.jpg"] } });
  expect(mocks.publicEq).toHaveBeenCalledWith("is_published", true);
  expect(result.urls).toEqual({ "public.jpg": "/api/public/media/article-image?path=public.jpg" });
});

it("returns admin draft images as data after a fresh role check", async () => {
  const result = await getAdminArticleImageUrls({ data: { paths: ["draft.jpg"] } });
  expect(mocks.adminRpc).toHaveBeenCalledWith("has_role", { _user_id: "admin-id", _role: "admin" });
  expect(result.urls["draft.jpg"]).toBe(`data:image/jpeg;base64,${Buffer.from([1, 2, 3]).toString("base64")}`);
});

it("rejects draft image delivery when the caller is not an admin", async () => {
  mocks.adminRpc.mockResolvedValue({ data: false });
  await expect(getAdminArticleImageUrls({ data: { paths: ["draft.jpg"] } })).rejects.toThrow();
  expect(mocks.download).not.toHaveBeenCalled();
});
