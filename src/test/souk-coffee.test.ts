import { describe, expect, it } from "vitest";
import { COFFEE_RESTRICTED, canSeeCoffee, coffeeErrorMessage, coffeeKindLabels, coffeeKinds, coffeeWhatsappText, isCoffeeKind, isCoffeePhoto, roastLabels, soukSections } from "@/lib/souk-coffee";

describe("coffee products section", () => {
  it("is open to coffee distributors and machine technicians", () => {
    expect(canSeeCoffee({ signedIn: true, accountType: "seeker", profession: "موزع القهوة" })).toBe(true);
    expect(canSeeCoffee({ signedIn: true, accountType: "seeker", profession: "تقني آلات القهوة" })).toBe(true);
  });

  it("is closed to café owners, baristas, other professions and visitors", () => {
    expect(canSeeCoffee({ signedIn: true, accountType: "owner", profession: null })).toBe(false);
    expect(canSeeCoffee({ signedIn: true, accountType: "owner", profession: "موزع القهوة" })).toBe(false);
    expect(canSeeCoffee({ signedIn: true, accountType: "seeker", profession: "بارستا" })).toBe(false);
    expect(canSeeCoffee({ signedIn: true, accountType: "seeker", profession: "مسير مقهى / مطعم" })).toBe(false);
    expect(canSeeCoffee({ signedIn: false, accountType: "seeker", profession: "موزع القهوة" })).toBe(false);
  });

  it("is open to admins whatever their profession", () => {
    expect(canSeeCoffee({ signedIn: true, isAdmin: true, profession: null })).toBe(true);
  });

  it("shows the third tab only to allowed accounts, after 'مستعمل' and 'جديد'", () => {
    expect(soukSections(true)).toEqual(["used", "new", "coffee"]);
    expect(soukSections(false)).toEqual(["used", "new"]);
  });

  it("tells everyone else the section is for distributors and technicians", () => {
    expect(COFFEE_RESTRICTED).toBe("هاد القسم خاص بالموزعين والتقنيين");
  });

  it("offers the five product kinds and three roast levels", () => {
    expect([...coffeeKinds]).toEqual(["beans", "ground", "capsules", "pods", "other"]);
    expect(isCoffeeKind("capsules")).toBe(true);
    expect(isCoffeeKind("machine")).toBe(false);
    expect(Object.keys(coffeeKindLabels)).toHaveLength(5);
    expect(roastLabels).toEqual({ light: "فاتح", medium: "متوسط", dark: "غامق" });
  });

  it("writes a WhatsApp message with the product name and no price", () => {
    const text = coffeeWhatsappText({ name: "خلطة الأطلس", quantity: "1 كيلو", company_name: "شركة البن" });
    expect(text).toBe('سلام شركة البن، شفت فقهوتي المنتوج "خلطة الأطلس" (1 كيلو). بغيت نعرف الثمن وأقل كمية للطلب من فضلكم.');
    expect(text).not.toContain("درهم");
  });

  it("accepts photos only from the product's own coffee folder", () => {
    const id = "11111111-1111-4111-8111-111111111111";
    const name = "photo-22222222-2222-4222-8222-222222222222.jpg";
    expect(isCoffeePhoto(id, `coffee/${id}/${name}`)).toBe(true);
    expect(isCoffeePhoto(id, `new/${id}/${name}`)).toBe(false);
  });

  it("explains the 20 active products limit and the admin-only rule", () => {
    expect(coffeeErrorMessage("company_coffee_limit")).toContain("20");
    expect(coffeeErrorMessage('new row violates row-level security policy for table "souk_coffee_products"')).toContain("غير المدير");
  });
});
