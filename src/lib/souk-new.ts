import { brandModel, listingPhotoName, listingTitle, type SoukKind } from "@/lib/souk";

/** Brand-new machines: only admins post them, on behalf of subscribed companies. */
export const MAX_COMPANY_ACTIVE = 10;
/** Folder that holds every new-machine photo; the listing id comes next. */
export const NEW_PHOTO_OWNER = "new";

export type NewListing = {
  id: string; company_id: string; kind: SoukKind; brand: string; model: string; groups: number | null;
  description: string; photos: string[]; created_at: string; updated_at: string;
  company_name: string; company_city: string; company_shows_phone: boolean;
};
export const NEW_LISTING_COLUMNS = "id,company_id,kind,brand,model,groups,description,photos,created_at,updated_at,company_name,company_city,company_shows_phone";

export type Company = { id: string; name: string; city: string; whatsapp: string; show_phone: boolean; sub_start: string; sub_end: string };

export function newListingPhotoUrl(listingId: string, path: string | undefined): string | null {
  const name = path ? listingPhotoName(NEW_PHOTO_OWNER, listingId, path) : null;
  return name ? `/api/public/media/souk-new-photo?id=${encodeURIComponent(listingId)}&name=${encodeURIComponent(name)}` : null;
}

/** The ready message a buyer sends to the company; there is no price on the platform. */
export function quoteWhatsappText(listing: Pick<NewListing, "kind" | "groups" | "brand" | "model" | "company_name">) {
  return `سلام ${listing.company_name}، شفت فقهوتي ${listingTitle(listing)} جديدة: ${[listing.brand, listing.model].filter(Boolean).join(" ")}. بغيت عرض ثمن من فضلكم.`;
}
export function newListingLabel(listing: Pick<NewListing, "kind" | "groups" | "brand" | "model">) {
  return `${listingTitle(listing)} ${brandModel(listing)}`.trim();
}

/** Today's date in Morocco as YYYY-MM-DD, the same day the database compares against. */
export function moroccoToday(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Casablanca" }).format(now);
}
export type SubscriptionState = "active" | "upcoming" | "expired";
/** A company's listings show only from the start date through the end date, both included. */
export function subscriptionState(company: Pick<Company, "sub_start" | "sub_end">, today = moroccoToday()): SubscriptionState {
  if (today < company.sub_start) return "upcoming";
  return today > company.sub_end ? "expired" : "active";
}
export const subscriptionLabels: Record<SubscriptionState, string> = { active: "الاشتراك ساري", upcoming: "الاشتراك مازال ما بدا", expired: "الاشتراك سالا" };

/** Stored as digits only with the country code, so WhatsApp links always open. */
export function normalizeCompanyWhatsapp(input: string): string | null {
  let digits = input.replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (/^0[5-7]\d{8}$/.test(digits)) digits = `212${digits.slice(1)}`;
  return /^\d{9,15}$/.test(digits) ? digits : null;
}

export function newListingErrorMessage(message: string | undefined): string {
  if (message?.includes("company_active_limit")) return `هاد الشركة وصلات الحد ديال ${MAX_COMPANY_ACTIVE} إعلانات نشطة. وقّف شي إعلان ولا حيدو.`;
  if (message?.includes("groups_required")) return "اختار عدد الرؤوس ديال الماكينة.";
  if (message?.includes("invalid_photo")) return "كاين مشكل فالتصاور. حيدهم وعاود زيدهم.";
  if (message?.includes("row-level security") || message?.includes("permission denied")) return "غير المدير اللي يقدر يزيد ولا يعدل الآلات الجديدة.";
  return "تعذر الحفظ. عاود المحاولة.";
}
