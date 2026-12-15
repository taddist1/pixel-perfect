import { beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ limit: vi.fn(), inIds: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => ({
  inputValidator: (validate: (input: unknown) => unknown) => ({ handler: (handler: (input: unknown) => unknown) =>
    (input: { data: unknown }) => handler({ data: validate(input.data) }) }),
}) }));
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({ from: () => ({
  select: () => ({ in: mocks.inIds }),
}) }) }));
import { getSeekerAvatarUrls } from "@/lib/seeker-avatars.functions";
const id = "aabbccdd-1234-4567-8910-aabbccddeeff";

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "test-key");
  vi.stubEnv("SUPABASE_URL", "https://example.test");
  mocks.inIds.mockReturnValue({ limit: mocks.limit });
  mocks.limit.mockResolvedValue({ data: [{ id, avatar_url: `${id}/avatar.jpg` }], error: null });
});

it("uses a rechecked route only for a current public seeker's owned photo", async () => {
  const result = await getSeekerAvatarUrls({ data: { ids: [id] } });
  expect(mocks.inIds).toHaveBeenCalledWith("id", [id]);
  expect(result.urls[id]).toBe(`/api/public/media/seeker-avatar?id=${id}`);
});

it("gives no route for a private or missing profile", async () => {
  mocks.limit.mockResolvedValue({ data: [], error: null });
  expect((await getSeekerAvatarUrls({ data: { ids: [id] } })).urls).toEqual({});
});

it("rejects paths pointing to another account or traversing folders", async () => {
  mocks.limit.mockResolvedValue({ data: [
    { id, avatar_url: "other-account/avatar.jpg" },
    { id, avatar_url: `${id}/../private.jpg` },
  ], error: null });
  expect((await getSeekerAvatarUrls({ data: { ids: [id] } })).urls).toEqual({});
});

it("never returns a photo when public visibility cannot be verified", async () => {
  mocks.limit.mockResolvedValue({ data: null, error: { message: "offline" } });
  await expect(getSeekerAvatarUrls({ data: { ids: [id] } })).rejects.toThrow();
});
