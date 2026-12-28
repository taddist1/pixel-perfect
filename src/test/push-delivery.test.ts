import { beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  build: vi.fn(),
  deleteIn: vi.fn(),
  fetch: vi.fn(),
  endpoint: "https://example.com/not-push",
  notice: { title: "t", body: "b", url: "/" },
}));

vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => ({ middleware: () => ({ handler: (handler: () => unknown) => handler }) }),
}));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@pushforge/builder", () => ({ buildPushHTTPRequest: mocks.build }));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: { from: (table: string) => table === "notifications" ? {
    update: () => ({ is: () => ({ gt: () => ({ select: async () => ({ data: [{ id: "notice", user_id: "user", ...mocks.notice }] }) }) }) }),
  } : {
    select: () => ({ in: async () => ({ data: [{ id: "sub", user_id: "user", endpoint: mocks.endpoint, p256dh: "key", auth: "auth" }] }) }),
    delete: () => ({ in: mocks.deleteIn }),
  } },
}));

import { flushPush } from "@/lib/push.functions";

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("VAPID_PRIVATE_JWK", "{}");
  vi.stubGlobal("fetch", mocks.fetch);
  mocks.endpoint = "https://example.com/not-push";
  mocks.notice = { title: "t", body: "b", url: "/" };
  mocks.deleteIn.mockResolvedValue({ error: null });
  mocks.build.mockResolvedValue({ endpoint: mocks.endpoint, headers: {}, body: "payload" });
  mocks.fetch.mockResolvedValue({ ok: true, status: 200 });
});

it("never contacts an untrusted stored push destination", async () => {
  await expect(flushPush()).resolves.toEqual({ sent: 0 });

  expect(mocks.build).not.toHaveBeenCalled();
  expect(mocks.fetch).not.toHaveBeenCalled();
  expect(mocks.deleteIn).toHaveBeenCalledWith("id", ["sub"]);
});

it("blocks redirects even from an allowed push provider", async () => {
  mocks.endpoint = "https://fcm.googleapis.com/fcm/send/example";
  mocks.build.mockResolvedValue({ endpoint: mocks.endpoint, headers: {}, body: "payload" });

  await expect(flushPush()).resolves.toEqual({ sent: 1 });
  expect(mocks.fetch).toHaveBeenCalledWith(mocks.endpoint, expect.objectContaining({ redirect: "manual" }));

  mocks.fetch.mockResolvedValue({ ok: false, status: 302 });
  await expect(flushPush()).resolves.toEqual({ sent: 0 });
  expect(mocks.deleteIn).not.toHaveBeenCalled();
});

it("never sends a sender's name, request text or reply from an old account notification", async () => {
  mocks.endpoint = "https://fcm.googleapis.com/fcm/send/example";
  mocks.notice = { title: "malicious sender name", body: "unwanted request or reply", url: "/account" };
  mocks.build.mockResolvedValue({ endpoint: mocks.endpoint, headers: {}, body: "payload" });

  await expect(flushPush()).resolves.toEqual({ sent: 1 });
  expect(mocks.build).toHaveBeenCalledWith(expect.objectContaining({
    message: expect.objectContaining({ payload: {
      title: "جديد فحسابك",
      body: "دخل لحسابك باش تشوف الطلبات والردود الجديدة.",
      url: "/account",
    } }),
  }));
});
