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
