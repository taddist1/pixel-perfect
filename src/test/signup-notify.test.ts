import { beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  userId: "aabbccdd-1234-4567-8910-aabbccddeeff",
  getUserById: vi.fn(),
  sendTemplateEmail: vi.fn(),
}));

vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => ({
    middleware: () => ({
      handler: (handler: (input: unknown) => unknown) => () => handler({ context: { userId: mocks.userId } }),
    }),
  }),
}));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: { auth: { admin: { getUserById: mocks.getUserById } } },
}));
vi.mock("@/lib/email-templates/send-email", () => ({ sendTemplateEmail: mocks.sendTemplateEmail }));

import { notifyNewSignup } from "@/lib/signup-notify.functions";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.sendTemplateEmail.mockResolvedValue({ sent: true });
});

it("looks up and alerts only the authenticated caller's fresh account", async () => {
  mocks.getUserById.mockResolvedValue({ data: { user: {
    id: mocks.userId,
    created_at: new Date().toISOString(),
    email: "new@example.test",
    app_metadata: { provider: "email" },
    user_metadata: { full_name: "مستخدم جديد" },
  } } });

  await notifyNewSignup();

  expect(mocks.getUserById).toHaveBeenCalledExactlyOnceWith(mocks.userId);
  expect(mocks.sendTemplateEmail).toHaveBeenCalledTimes(1);
});

it("does not alert for an old account", async () => {
  mocks.getUserById.mockResolvedValue({ data: { user: {
    id: mocks.userId,
    created_at: "2020-01-01T00:00:00.000Z",
    email: "old@example.test",
  } } });

  await notifyNewSignup();

  expect(mocks.sendTemplateEmail).not.toHaveBeenCalled();
});
