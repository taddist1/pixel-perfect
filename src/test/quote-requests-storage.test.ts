import { beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ lookup: vi.fn(), insert: vi.fn(), stored: vi.fn() }));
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
  from: () => ({ upsert: mocks.insert, select: () => ({ match: () => ({ maybeSingle: mocks.stored }) }) }),
} }));
import { saveWhatsappQuoteRequest } from "@/lib/quote-requests.functions";

const request = { id: "11111111-2222-4333-8444-555555555555", distributor_id: "aabbccdd-1234-4567-8910-aabbccddeeff", business_name: "مقهى الأطلس", city: "الرباط", phone: "0612345678", products: "حبوب أرابيكا", quantity: "20 كيلو", notes: "تسليم صباحاً" };
beforeEach(() => {
  vi.clearAllMocks();
  mocks.lookup.mockResolvedValue({ data: { profession: "موزع القهوة", phone: "0698765432", company_name: "شركة البن" }, error: null });
  mocks.insert.mockResolvedValue({ error: null });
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
});