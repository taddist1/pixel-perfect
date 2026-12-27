import { listingPhotoName } from "@/lib/souk";

/** Coffee products: posted by admins for subscribed companies, visible to distributors and technicians only. */
export const MAX_COMPANY_COFFEE_ACTIVE = 20;
/** Folder that holds every coffee-product photo; the product id comes next. */
export const COFFEE_PHOTO_OWNER = "coffee";
export const COFFEE_RESTRICTED = "هاد القسم خاص بالموزعين والتقنيين";
/** The two professions that may open the section, exactly as the database checks them. */
export const COFFEE_PROFESSIONS = ["موزع القهوة", "تقني آلات القهوة"] as const;

export const coffeeKinds = ["beans", "ground", "capsules", "pods", "other"] as const;
export type CoffeeKind = (typeof coffeeKinds)[number];
export const coffeeKindLabels: Record<CoffeeKind, string> = { beans: "حبوب", ground: "مطحونة", capsules: "كبسولات", pods: "بودز", other: "أخرى" };
export const isCoffeeKind = (value: unknown): value is CoffeeKind => coffeeKinds.includes(value as CoffeeKind);

export const roasts = ["light", "medium", "dark"] as const;
export type Roast = (typeof roasts)[number];
export const roastLabels: Record<Roast, string> = { light: "فاتح", medium: "متوسط", dark: "غامق" };

export type CoffeeProduct = {
  id: string; company_id: string; kind: CoffeeKind; name: string; quantity: string; min_order: string; origin: string; roast: Roast | null;
  description: string; photos: string[]; created_at: string; updated_at: string;
  company_name: string; company_city: string; company_shows_phone: boolean;
};
export const COFFEE_PRODUCT_COLUMNS = "id,company_id,kind,name,quantity,min_order,origin,roast,description,photos,created_at,updated_at,company_name,company_city,company_shows_phone";

/** The database decides the same thing again on every read; this only chooses what the screen offers. */
export function canSeeCoffee(viewer: { signedIn: boolean; isAdmin?: boolean; accountType?: "owner" | "seeker" | null; profession?: string | null }): boolean {
  if (!viewer.signedIn) return false;
  if (viewer.isAdmin) return true;
  // A café owner stays out even with one of these professions saved on the profile.
  return viewer.accountType === "seeker" && (COFFEE_PROFESSIONS as readonly string[]).includes((viewer.profession ?? "").trim());
}

export type SoukSection = "used" | "new" | "coffee";
export const soukSectionLabels: Record<SoukSection, string> = { used: "مستعمل", new: "جديد", coffee: "منتوجات القهوة" };
/** The coffee tab is offered only to those allowed to open it. */
export function soukSections(coffeeAllowed: boolean): SoukSection[] {
  return coffeeAllowed ? ["used", "new", "coffee"] : ["used", "new"];
}

/** True only for a photo stored in this product's own folder. */
export function isCoffeePhoto(productId: string, path: string): boolean {
  return listingPhotoName(COFFEE_PHOTO_OWNER, productId, path) !== null;
}

/** The ready message; the price is agreed with the company on WhatsApp, never on the platform. */
export function coffeeWhatsappText(product: Pick<CoffeeProduct, "name" | "quantity" | "company_name">) {
  return `سلام ${product.company_name}، شفت فقهوتي المنتوج "${product.name}" (${product.quantity}). بغيت نعرف الثمن وأقل كمية للطلب من فضلكم.`;
}

export function coffeeErrorMessage(message: string | undefined): string {
  if (message?.includes("company_coffee_limit")) return `هاد الشركة وصلات الحد ديال ${MAX_COMPANY_COFFEE_ACTIVE} منتوج مفعل. وقّف شي منتوج ولا حيدو.`;
  if (message?.includes("invalid_photo")) return "كاين مشكل فالتصاور. حيدهم وعاود زيدهم.";
  if (message?.includes("row-level security") || message?.includes("permission denied")) return "غير المدير اللي يقدر يزيد ولا يعدل منتوجات القهوة.";
  return "تعذر الحفظ. عاود المحاولة.";
}
