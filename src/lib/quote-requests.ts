import { z } from "zod";

const text = (label: string, max: number) =>
  z.string().trim().min(1, `${label} مطلوب`).max(max, `${label} طويل بزاف`);

export const quoteRequestSchema = z.object({
  business_name: text("اسم المقهى أو المشروع", 120),
  city: text("مدينة التسليم", 80),
  products: text("المنتوجات المطلوبة", 500),
  quantity: text("الكمية", 120),
  notes: z.string().trim().max(1000, "الملاحظات طويلة بزاف"),
});
export type QuoteRequestInput = z.infer<typeof quoteRequestSchema>;

export const savedQuoteRequestSchema = quoteRequestSchema.extend({
  phone: text("هاتف التواصل", 30).refine((value) => /^\+?[\d\s()-]{8,30}$/.test(value) && value.replace(/\D/g, "").length >= 8, "رقم هاتف غير صالح"),
});
export const submitQuoteRequestSchema = savedQuoteRequestSchema.extend({
  id: z.string().uuid(),
  distributor_id: z.string().uuid(),
});

export const QUOTE_LIMIT_MESSAGE = "صيفطتي بزاف ديال الطلبات فوقت قصير. عاود المحاولة من بعد ساعة.";

/** Same number in any common format (06…, +2126…, spaces) maps to one throttle key. */
export function quotePhoneKey(phone: string) {
  return phone.replace(/\D/g, "").slice(-9);
}

/** The ready WhatsApp message carrying the request details to the distributor. */
export function quoteRequestMessage(input: QuoteRequestInput, distributorName: string) {
  return [
    `سلام ${distributorName}، شفت ملفك فمنصة قهوتي وبغيت عرض ثمن:`,
    `• المقهى / المشروع: ${input.business_name}`,
    `• مدينة التسليم: ${input.city}`,
    `• المنتوجات المطلوبة: ${input.products}`,
    `• الكمية: ${input.quantity}`,
    ...(input.notes ? [`• ملاحظات: ${input.notes}`] : []),
  ].join("\n");
}
