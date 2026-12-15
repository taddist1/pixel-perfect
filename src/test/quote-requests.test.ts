import { describe, expect, it } from "vitest";
import { quoteRequestMessage, quoteRequestSchema, submitQuoteRequestSchema } from "@/lib/quote-requests";
import { canAddProductPhoto, MAX_PRODUCT_PHOTOS, productPhotoName, productPhotoUrls } from "@/lib/product-photos";

const id = "aabbccdd-1234-4567-8910-aabbccddeeff";
const name = "product-11111111-2222-4333-8444-555555555555.jpg";
const valid = { business_name: "مقهى الأطلس", city: "الرباط", products: "حبوب أرابيكا", quantity: "20 كيلو فالشهر", notes: "" };

describe("quote requests to coffee distributors", () => {
  it("requires a recipient, retry identifier and contact phone for saved quotes", () => {
    const request = { ...valid, id, distributor_id: id, phone: "0612345678" };
    expect(submitQuoteRequestSchema.parse(request)).toEqual(request);
    expect(submitQuoteRequestSchema.safeParse({ ...request, phone: "" }).success).toBe(false);
    expect(submitQuoteRequestSchema.safeParse({ ...request, distributor_id: "not-a-profile" }).success).toBe(false);
    expect(submitQuoteRequestSchema.safeParse({ ...request, id: "" }).success).toBe(false);
  });
  it("puts the café, delivery city, products and quantity in the WhatsApp message", () => {
    const message = quoteRequestMessage(quoteRequestSchema.parse({ ...valid, products: "  حبوب أرابيكا " }), "شركة البن");
    for (const part of ["شركة البن", "مقهى الأطلس", "الرباط", "حبوب أرابيكا", "20 كيلو فالشهر"]) expect(message).toContain(part);
    expect(message).not.toContain("ملاحظات");
  });
  it("refuses a request without products or quantity", () => {
    expect(quoteRequestSchema.safeParse({ ...valid, products: " " }).success).toBe(false);
    expect(quoteRequestSchema.safeParse({ ...valid, quantity: "" }).success).toBe(false);
  });
});

describe("distributor product photos", () => {
  it("allows at most six photos", () => {
    expect(MAX_PRODUCT_PHOTOS).toBe(6);
    expect(canAddProductPhoto(Array(5).fill("x"))).toBe(true);
    expect(canAddProductPhoto(Array(6).fill("x"))).toBe(false);
  });
  it("serves only photos stored in the distributor's own folder", () => {
    expect(productPhotoName(id, `${id}/${name}`)).toBe(name);
    expect(productPhotoName(id, `other-account/${name}`)).toBeNull();
    expect(productPhotoName(id, `${id}/../${name}`)).toBeNull();
    expect(productPhotoName(id, `${id}/avatar-1.jpg`)).toBeNull();
    expect(productPhotoUrls(id, [`${id}/${name}`, `other/${name}`])).toEqual([
      { path: `${id}/${name}`, url: `/api/public/media/product-photo?id=${id}&name=${name}` },
    ]);
  });
});
