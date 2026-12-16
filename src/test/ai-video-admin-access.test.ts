import { beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), single: vi.fn(), createSignedUrls: vi.fn() }));

vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    const builder = {
      middleware: () => builder,
      handler: () => vi.fn(),
      inputValidator: (validate: (input: unknown) => unknown) => ({
        handler: (handler: (input: unknown) => unknown) => (input: { data: unknown }) =>
          handler({ data: validate(input.data), context: {
            userId: "admin-id",
            supabase: {
              rpc: mocks.rpc,
              from: () => ({ select: () => ({ eq: () => ({ single: mocks.single }) }) }),
            },
          } }),
      }),
    };
    return builder;
  },
}));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: { storage: { from: () => ({ createSignedUrls: mocks.createSignedUrls }) } },
}));

import { getAiVideoClips } from "@/lib/ai-videos.functions";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.rpc.mockResolvedValue({ data: true });
  mocks.single.mockResolvedValue({ data: { scenes: [{ path: "video-id/00.mp4" }] } });
});

it("returns role-rechecked preview routes instead of reusable storage links", async () => {
  const id = "aabbccdd-1234-4567-8910-aabbccddeeff";
  const result = await getAiVideoClips({ data: { id } });

  expect(result.urls).toEqual([`/api/admin/media/ai-video?id=${id}&index=0`]);
  expect(mocks.createSignedUrls).not.toHaveBeenCalled();
});

it("does not issue a preview route after admin access is removed", async () => {
  mocks.rpc.mockResolvedValue({ data: false });

  await expect(getAiVideoClips({ data: { id: "aabbccdd-1234-4567-8910-aabbccddeeff" } })).rejects.toThrow();
});
