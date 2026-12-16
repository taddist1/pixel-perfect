import { beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ lookup: vi.fn(), insert: vi.fn(), stored: vi.fn(), slot: vi.fn(), header: vi.fn() }));
vi.mock("@tanstack/react-start/server", () => ({ getRequestHeader: mocks.header }));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => ({
    inputValidator: (validate: (input: unknown) => unknown) => ({
      handler: (handler: (input: { data: unknown }) => unknown) => (input: { data: unknown }) => handler({ data: validate(input.data) }),
    }),
  }),
}));
vi.mock("@/lib/supabase-public.server", () => ({ createPublicClient: () => ({
  from: () => ({ select: () => ({ eq: () => ({ maybeSingle: mocks.lookup }) }) }),
}) }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {
  rpc: mocks.slot,
  from: () => ({ upsert: mocks.insert, select: () => ({ match: () => ({ maybeSingle: mocks.stored }) }) }),
} }));
import { saveWhatsappQuoteRequest } from "@/lib/quote-requests.functions";

const request = { id: "11111111-2222-4333-8444-555555555555", distributor_id: "aabbccdd-1234-4567-8910-aabbccddeeff", business_name: "مقهى الأطلس", city: "الرباط", phone: "0612345678", products: "حبوب أرابيكا", quantity: "20 كيلو", notes: "تسليم صباحاً" };
beforeEach(() => {
  vi.clearAllMocks();
  mocks.lookup.mockResolvedValue({ data: { profession: "موزع القهوة", phone: "0698765432", company_name: "شركة البن" }, error: null });
  mocks.insert.mockResolvedValue({ error: null });
  mocks.slot.mockResolvedValue({ data: "ok", error: null });
  mocks.header.mockImplementation((name: string) => (name === "cf-connecting-ip" ? "203.0.113.7" : undefined));
  mocks.stored.mockResolvedValue({ data: { id: request.id }, error: null });
});
it("stores all details without requiring login before returning WhatsApp", async () => {
  const result = await saveWhatsappQuoteRequest({ data: request });
  expect(mocks.insert).toHaveBeenCalledExactlyOnceWith(request, { onConflict: "id", ignoreDuplicates: true });
  expect(result.url).toContain("wa.me/212698765432");
  expect(decodeURIComponent(result.url)).toContain("مقهى الأطلس");
});
it("does not provide a WhatsApp link when saving fails", async () => {
  mocks.insert.mockResolvedValue({ error: { message: "write failed" } });
  await expect(saveWhatsappQuoteRequest({ data: request })).rejects.toThrow("تعذر حفظ الطلب");
});
it("does not save requests for non-distributors", async () => {
  mocks.lookup.mockResolvedValue({ data: { profession: "بارستا", phone: "0698765432" }, error: null });
  await expect(saveWhatsappQuoteRequest({ data: request })).rejects.toThrow();
  expect(mocks.insert).not.toHaveBeenCalled();
});
it("keeps the retry identifier so duplicate retries cannot create a second row", async () => {
  await saveWhatsappQuoteRequest({ data: request });
  await saveWhatsappQuoteRequest({ data: request });
  expect(mocks.insert).toHaveBeenNthCalledWith(2, request, { onConflict: "id", ignoreDuplicates: true });
});
it("does not report success when a retry has different details from the stored row", async () => {
  mocks.stored.mockResolvedValue({ data: null, error: null });
  await expect(saveWhatsappQuoteRequest({ data: request })).rejects.toThrow("تعذر تأكيد حفظ");
});it.each(["phone_limit", "client_limit"])("stores nothing and opens no WhatsApp link once the %s is reached", async (refusal) => {
  mocks.slot.mockResolvedValue({ data: refusal, error: null });
  await expect(saveWhatsappQuoteRequest({ data: request })).rejects.toThrow("عاود المحاولة من بعد ساعة");
  expect(mocks.insert).not.toHaveBeenCalled();
});
it("throttles one number in any format and never stores the visitor's address", async () => {
  await saveWhatsappQuoteRequest({ data: { ...request, phone: "+212 612-345-678" } });
  const args = mocks.slot.mock.calls[0]?.[1] as { _request_id: string; _phone_key: string; _client_key: string };
  expect(args._request_id).toBe(request.id);
  expect(args._phone_key).toBe("612345678");
  expect(args._client_key).toMatch(/^[0-9a-f]{64}$/);
  expect(args._client_key).not.toContain("203.0.113.7");
});
it("does not save when the spam guard cannot be checked", async () => {
  mocks.slot.mockResolvedValue({ data: null, error: { message: "down" } });
  await expect(saveWhatsappQuoteRequest({ data: request })).rejects.toThrow("تعذر حفظ الطلب");
  expect(mocks.insert).not.toHaveBeenCalled();
});
