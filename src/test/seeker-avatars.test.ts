import { beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ limit: vi.fn(), sign: vi.fn(), inIds: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => ({
  inputValidator: (validate: (input: unknown) => unknown) => ({ handler: (handler: (input: unknown) => unknown) =>
    (input: { data: unknown }) => handler({ data: validate(input.data) }) }),
}) }));
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({ from: () => ({
  select: () => ({ in: mocks.inIds }),
}) }) }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {
  storage: { from: () => ({ createSignedUrls: mocks.sign }) },
} }));
import { getSeekerAvatarUrls } from "@/lib/seeker-avatars.functions";
const id = "aabbccdd-1234-4567-8910-aabbccddeeff";

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "test-key");
  vi.stubEnv("SUPABASE_URL", "https://example.test");
  mocks.inIds.mockReturnValue({ limit: mocks.limit });
  mocks.limit.mockResolvedValue({ data: [{ id, avatar_url: `${id}/avatar.jpg` }], error: null });
  mocks.sign.mockResolvedValue({ data: [{ path: `${id}/avatar.jpg`, signedUrl: "https://example.test/signed" }], error: null });
});

it("signs only the current public seeker's owned photo for one hour", async () => {
  const result = await getSeekerAvatarUrls({ data: { ids: [id] } });
  expect(mocks.inIds).toHaveBeenCalledWith("id", [id]);
  expect(mocks.sign).toHaveBeenCalledWith([`${id}/avatar.jpg`], 3600);
  expect(result.urls[id]).toBe("https://example.test/signed");
});
it("does not sign a private or missing profile", async () => {
  mocks.limit.mockResolvedValue({ data: [], error: null });
  expect((await getSeekerAvatarUrls({ data: { ids: [id] } })).urls).toEqual({});
  expect(mocks.sign).not.toHaveBeenCalled();
});
it("rejects paths pointing to another account or traversing folders", async () => {
  mocks.limit.mockResolvedValue({ data: [
    { id, avatar_url: "other-account/avatar.jpg" },
    { id, avatar_url: `${id}/../private.jpg` },
  ], error: null });
  expect((await getSeekerAvatarUrls({ data: { ids: [id] } })).urls).toEqual({});
  expect(mocks.sign).not.toHaveBeenCalled();
});
it("never signs photos when public visibility cannot be verified", async () => {
  mocks.limit.mockResolvedValue({ data: null, error: { message: "offline" } });
  await expect(getSeekerAvatarUrls({ data: { ids: [id] } })).rejects.toThrow();
  expect(mocks.sign).not.toHaveBeenCalled();
});