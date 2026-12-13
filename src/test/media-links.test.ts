import { beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ limit: vi.fn(), sign: vi.fn(), eq: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => ({
  inputValidator: (validate: (input: unknown) => unknown) => ({ handler: (handler: (input: unknown) => unknown) =>
    (input: { data: unknown }) => handler({ data: validate(input.data) }) }),
}) }));
vi.mock("@/lib/supabase-public.server", () => ({
  MEDIA_LINK_SECONDS: 3600,
  createPublicClient: () => ({ from: () => ({ select: () => ({ eq: mocks.eq }) }) }),
}));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {
  storage: { from: () => ({ createSignedUrls: mocks.sign }) },
} }));
import { getEducationalVideoUrls } from "@/lib/educational-videos.functions";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.eq.mockReturnValue({ in: () => ({ limit: mocks.limit }) });
  mocks.sign.mockImplementation((paths: string[]) => Promise.resolve({ data: paths.map((p) => ({ signedUrl: `signed:${p}` })), error: null }));
});

it("links only currently published videos, for one hour", async () => {
  mocks.limit.mockResolvedValue({ data: [{ video_path: "shown.mp4" }], error: null });
  const result = await getEducationalVideoUrls({ data: { paths: ["shown.mp4", "hidden.mp4"] } });
  expect(mocks.eq).toHaveBeenCalledWith("is_published", true);
  expect(mocks.sign).toHaveBeenCalledWith(["shown.mp4"], 3600);
  expect(result.urls).toEqual({ "shown.mp4": "signed:shown.mp4" });
});
it("gives no link for a hidden video", async () => {
  mocks.limit.mockResolvedValue({ data: [], error: null });
  expect((await getEducationalVideoUrls({ data: { paths: ["hidden.mp4"] } })).urls).toEqual({});
  expect(mocks.sign).not.toHaveBeenCalled();
});
it("gives no link when publication cannot be verified", async () => {
  mocks.limit.mockResolvedValue({ data: null, error: { message: "offline" } });
  await expect(getEducationalVideoUrls({ data: { paths: ["shown.mp4"] } })).rejects.toThrow();
  expect(mocks.sign).not.toHaveBeenCalled();
});
