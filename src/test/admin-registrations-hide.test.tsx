import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import type { Registration } from "@/lib/registrations";

const mocks = vi.hoisted(() => ({ list: vi.fn(), hide: vi.fn(), restore: vi.fn(), update: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: unknown) => ({ options }),
  Link: ({ children }: { children: ReactNode }) => <a href="/">{children}</a>,
}));
vi.mock("@/lib/registrations.functions", () => ({ listRegistrations: mocks.list, hideRegistration: mocks.hide, restoreRegistration: mocks.restore, updateRegistration: mocks.update }));
vi.mock("@/lib/use-cities", () => ({ useCities: () => ["فاس"] }));
import { Route } from "@/routes/_authenticated/admin.registrations";

const base: Registration = { id: "a", created_at: "2026-12-07T11:00:00Z", email: "said@example.com", login_phone: null, full_name: "سعيد بوكام",
  city: "فاس", phone: "0695316024", account_type: "owner", profession: null, experience_years: null, avatar_url: null, is_available: true, skills: [], signup_source: null, hidden: false };
const twin: Registration = { ...base, id: "b", email: null, login_phone: "0695316024", phone: null, full_name: "سعيد ب", hidden: true };
const other: Registration = { ...base, id: "c", email: "karim@example.com", phone: "0611111111", full_name: "كريم" };

function mount() {
  const Page = (Route as unknown as { options: { component: () => ReactNode } }).options.component;
  render(<QueryClientProvider client={new QueryClient()}><Page /></QueryClientProvider>);
}
beforeEach(() => {
  vi.clearAllMocks();
  mocks.list.mockResolvedValue({ registrations: [base, twin, other] });
  mocks.hide.mockResolvedValue({ ok: true });
  mocks.restore.mockResolvedValue({ ok: true });
});
afterEach(cleanup);

it("shows only visible accounts by default and hints at a duplicate that is hidden", async () => {
  mount();
  expect(await screen.findByText("سعيد بوكام")).toBeTruthy();
  expect(screen.queryByText("سعيد ب")).toBeNull();
  expect(screen.getByText("2 من 2 مسجل")).toBeTruthy();
  expect(screen.getByLabelText("الحسابات المخفية (1)")).toBeTruthy();
  const badges = screen.getAllByText("مكرر؟");
  expect(badges).toHaveLength(1);
  expect(badges[0]?.getAttribute("title")).toContain("سعيد ب (مخفي)");
});

it("asks for confirmation with the account's details before hiding, then refreshes", async () => {
  mount();
  const buttons = await screen.findAllByRole("button", { name: "إخفاء الحساب" });
  fireEvent.click(buttons[0]!);
  const dialog = await screen.findByRole("alertdialog", { name: "إخفاء هاد الحساب؟" });
  expect(within(dialog).getByText("الحساب وإعلاناتو فالسوق وعروض الخدمة ديالو غادي يتخباو من المنصة. تقدر ترجعو من بعد.")).toBeTruthy();
  for (const detail of ["سعيد بوكام", "0695316024", "said@example.com", new Date(base.created_at).toLocaleDateString("ar-MA")]) {
    expect(within(dialog).getByText(detail)).toBeTruthy();
  }
  expect(within(dialog).getByRole("button", { name: "إلغاء" })).toBeTruthy();
  expect(mocks.hide).not.toHaveBeenCalled();
  fireEvent.click(within(dialog).getByRole("button", { name: "إخفاء" }));
  await waitFor(() => expect(mocks.hide).toHaveBeenCalledWith({ data: { id: "a" } }));
  await waitFor(() => expect(mocks.list).toHaveBeenCalledTimes(2));
});

it("lists hidden accounts separately with a badge and restores one after a confirm", async () => {
  mount();
  fireEvent.click(await screen.findByLabelText("الحسابات المخفية (1)"));
  expect(await screen.findByText("سعيد ب")).toBeTruthy();
  expect(screen.queryByText("كريم")).toBeNull();
  expect(screen.getByText("مخفي")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "إخفاء الحساب" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "رجّع الحساب" }));
  const dialog = await screen.findByRole("alertdialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "رجّع" }));
  await waitFor(() => expect(mocks.restore).toHaveBeenCalledWith({ data: { id: "b" } }));
  expect(mocks.hide).not.toHaveBeenCalled();
});

it("keeps the dialog open and shows the server's reason when hiding is refused", async () => {
  mocks.hide.mockRejectedValue(new Error("ما يمكنش تخبي حساب ديال مدير."));
  mount();
  fireEvent.click((await screen.findAllByRole("button", { name: "إخفاء الحساب" }))[0]!);
  const dialog = await screen.findByRole("alertdialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "إخفاء" }));
  expect(await within(dialog).findByRole("alert")).toHaveProperty("textContent", "ما يمكنش تخبي حساب ديال مدير.");
});
