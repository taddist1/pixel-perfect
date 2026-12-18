import { readFileSync } from "node:fs";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ rows: [] as Record<string, unknown>[], updates: [] as { patch: unknown; filters: [string, unknown][] }[], push: vi.fn(), session: null as { user: { id: string } } | null }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  auth: {
    getSession: async () => ({ data: { session: mocks.session } }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe: vi.fn() } } }),
  },
  from: () => ({
    select: () => ({ eq: () => ({ order: () => ({ limit: async () => ({ data: mocks.rows }) }) }) }),
    update: (patch: unknown) => {
      const call = { patch, filters: [] as [string, unknown][] };
      mocks.updates.push(call);
      const chain = { eq: (k: string, v: unknown) => { call.filters.push([k, v]); return chain; }, is: (k: string, v: unknown) => { call.filters.push([k, v]); return chain; }, then: (ok: (v: unknown) => void) => ok({ error: null }) };
      return chain;
    },
  }),
} }));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
  useRouter: () => ({ history: { push: mocks.push } }),
}));
vi.mock("@/lib/jobs-query", () => ({ openJobsQueryOptions: () => ({ queryKey: ["jobs"], queryFn: async () => ({ jobs: [], count: 0 }) }) }));
import { MemberBell } from "@/components/JobAlerts";
import { missingRegistrationFields, type RegistrationFields } from "@/lib/registrations";
import { isLowPrice } from "@/lib/souk";
import { reviewState } from "@/lib/souk-review";

beforeEach(() => { mocks.rows = []; mocks.updates = []; mocks.push.mockReset(); mocks.session = null; });
afterEach(cleanup);
const mount = (userId?: string) => render(<QueryClientProvider client={new QueryClient()}><MemberBell {...(userId ? { userId } : {})} /></QueryClientProvider>);

it("lists the same missing profile fields as the database rule file", () => {
  const sql = readFileSync("src/test/notices-rules.sql", "utf8");
  const line = /SAMPLES-BEGIN\s+samples jsonb := '(.*)';\s+-- SAMPLES-END/.exec(sql)?.[1];
  if (!line) throw new Error("samples not found");
  const samples = JSON.parse(line) as { profile: RegistrationFields; missing: string[] }[];
  expect(samples.length).toBeGreaterThanOrEqual(6);
  for (const sample of samples) expect(missingRegistrationFields(sample.profile)).toEqual(sample.missing);
});

it("shows no bell to guests", async () => {
  mount();
  await waitFor(() => expect(screen.queryByRole("button", { name: "الإشعارات" })).toBeNull());
});

it("marks only the pressed notice as read, then opens its link", async () => {
  mocks.rows = [
    { id: "n1", title: "الملف ديالك باقي ناقص", body: "خاصك تزيد: المدينة.", url: "/account", read_at: null, created_at: "2026-12-18T10:00:00Z" },
    { id: "n2", title: "إشعار آخر", body: "", url: "/jobs", read_at: null, created_at: "2026-12-17T10:00:00Z" },
  ];
  mount("member-1");
  fireEvent.click(await screen.findByRole("button", { name: "الإشعارات" }));
  fireEvent.click(await screen.findByText("الملف ديالك باقي ناقص"));
  await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/account"));
  expect(mocks.updates).toHaveLength(1);
  expect(mocks.updates[0]?.filters).toEqual([["id", "n1"], ["user_id", "member-1"]]);
});

it("warns softly only for a price under 300 MAD", () => {
  expect(isLowPrice("299")).toBe(true);
  expect(isLowPrice("1")).toBe(true);
  expect(isLowPrice("300")).toBe(false);
  expect(isLowPrice("15 000")).toBe(false);
  expect(isLowPrice("")).toBe(false);
});

it("offers the review button again only after 24 hours", () => {
  const now = Date.parse("2026-12-18T12:00:00Z");
  expect(reviewState(undefined, now)).toBe("ask");
  expect(reviewState({ requested_at: "2026-12-18T11:00:00Z", pending: true }, now)).toBe("sent");
  expect(reviewState({ requested_at: "2026-12-18T11:00:00Z", pending: false }, now)).toBe("wait");
  expect(reviewState({ requested_at: "2026-12-17T11:59:00Z", pending: true }, now)).toBe("ask");
});
