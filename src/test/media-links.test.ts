import { beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ limit: vi.fn(), eq: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => ({
  inputValidator: (validate: (input: unknown) => unknown) => ({ handler: (handler: (input: unknown) => unknown) =>
    (input: { data: unknown }) => handler({ data: validate(input.data) }) }),
}) }));
vi.mock("@/lib/supabase-public.server", () => ({
  createPublicClient: () => ({ from: () => ({ select: () => ({ eq: mocks.eq }) }) }),
}));
import { getEducationalVideoUrls } from "@/lib/educational-videos.functions";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.eq.mockReturnValue({ in: () => ({ limit: mocks.limit }) });
});

it("uses a rechecked playback route only for currently published videos", async () => {
  mocks.limit.mockResolvedValue({ data: [{ video_path: "shown.mp4" }], error: null });
  const result = await getEducationalVideoUrls({ data: { paths: ["shown.mp4", "hidden.mp4"] } });
  expect(mocks.eq).toHaveBeenCalledWith("is_published", true);
  expect(result.urls).toEqual({ "shown.mp4": "/api/public/media/educational-video?path=shown.mp4" });
});

it("gives no link for a hidden video", async () => {
  mocks.limit.mockResolvedValue({ data: [], error: null });
  expect((await getEducationalVideoUrls({ data: { paths: ["hidden.mp4"] } })).urls).toEqual({});
});

it("gives no link when publication cannot be verified", async () => {
  mocks.limit.mockResolvedValue({ data: null, error: { message: "offline" } });
  await expect(getEducationalVideoUrls({ data: { paths: ["shown.mp4"] } })).rejects.toThrow();
});
