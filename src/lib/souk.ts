import { isTechnician, machineGroups } from "@/lib/technician-skills";

export type SoukKind = "machine" | "grinder";
export type SoukCondition = "like_new" | "good" | "needs_repair";
export type SellerType = "technician" | "owner" | "user";
export type WarrantyMonths = 1 | 3 | 6;

export const MAX_LISTING_PHOTOS = 6;
export const MAX_ACTIVE_LISTINGS = 20;
export const MAX_DAILY_LISTINGS = 5;
const SOLD_VISIBLE_DAYS = 7;
export const DESCRIPTION_MAX = 600;
/** Prices under this are probably a mistake or bait; the form warns but still lets the seller post. */
const LOW_PRICE_MAD = 300;
export const LOW_PRICE_WARNING = "واش الثمن صحيح؟ الإعلانات بثمن ماشي حقيقي كتخبّى.";
export function isLowPrice(input: string): boolean {
  const price = Number(input.replace(/\s/g, ""));
  return input.trim() !== "" && Number.isInteger(price) && price >= 1 && price < LOW_PRICE_MAD;
}
export const SOUK_RULES = [
  "تصاور حقيقية ديال الماكينة ولا الطحانة اللي كتبيع، ماشي إشهار ولا تصاور من الأنترنيت",
  "الثمن الحقيقي بالدرهم",
  "ماكينات وطحانات القهوة المستعملة فقط",
  "الإدارة كتراجع الإعلانات، واللي ما محترمش القواعد كيتخبّى",
] as const;
export const OTHER_BRAND = "ماركة أخرى";
export const WARRANTY_NOTE = "الضمانة على مسؤولية البائع، المنصة ماعندهاش دخل فيها";

export const kindLabels: Record<SoukKind, string> = { machine: "ماكينة قهوة", grinder: "طحانة" };
export const conditionLabels: Record<SoukCondition, string> = { like_new: "كيف الجديدة", good: "مزيانة", needs_repair: "خاصها إصلاح" };
export const sellerLabels: Record<SellerType, string> = { technician: "تقني", owner: "صاحب مشروع", user: "مستخدم" };
export const warrantyLabels: Record<WarrantyMonths, string> = { 1: "شهر", 3: "3 شهور", 6: "6 شهور" };
export const reportReasons = [["scam", "نصب"], ["wrong_info", "معلومات غالطة"], ["sold", "تباعت"], ["other", "آخر"]] as const;
export type ReportReason = (typeof reportReasons)[number][0];

export const kinds = Object.keys(kindLabels) as SoukKind[];
export const conditions = Object.keys(conditionLabels) as SoukCondition[];
export const sellerTypes = Object.keys(sellerLabels) as SellerType[];
export const warrantyOptions: WarrantyMonths[] = [1, 3, 6];

export function isKind(value: unknown): value is SoukKind { return value === "machine" || value === "grinder"; }
export function isCondition(value: unknown): value is SoukCondition { return typeof value === "string" && value in conditionLabels; }
export function isSellerType(value: unknown): value is SellerType { return typeof value === "string" && value in sellerLabels; }

/** Machines offer espresso and automatic brands; grinders offer grinder brands. */
export function brandsFor(kind: SoukKind): string[] {
  return machineGroups.filter((group) => (group.id === "grinder") === (kind === "grinder")).flatMap((group) => [...group.brands]);
}
export const knownBrands = [...new Set([...brandsFor("machine"), ...brandsFor("grinder")])];

/** The seller type always comes from the account, never from the listing form. */
export function sellerType(profile: { account_type?: string | null; profession?: string | null } | null | undefined): SellerType {
  if (profile?.account_type === "seeker" && isTechnician(profile.profession)) return "technician";
  if (profile?.account_type === "owner") return "owner";
  return "user";
}
/** Only technicians may promise a warranty. */
export function canOfferWarranty(type: SellerType) { return type === "technician"; }

export type ListingCore = { kind: SoukKind; groups: number | null; brand: string; model: string; price_mad: number };
export function listingTitle(listing: Pick<ListingCore, "kind" | "groups">): string {
  if (listing.kind === "grinder") return "طحانة قهوة";
  if (!listing.groups) return "ماكينة قهوة";
  return listing.groups === 1 ? "ماكينة قهوة رأس واحد" : `ماكينة قهوة ${listing.groups} رؤوس`;
}
export function brandModel(listing: Pick<ListingCore, "brand" | "model">) {
  return [listing.brand, listing.model].filter(Boolean).join(" · ");
}
export function formatPrice(price: number) {
  return String(Math.round(price)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

/** Sold listings stay public for 7 days, then leave the store. */
export function isPubliclyVisible(listing: { status: string; sold_at?: string | null }, now = Date.now()) {
  if (listing.status === "active") return true;
  if (listing.status !== "sold" || !listing.sold_at) return false;
  return now - new Date(listing.sold_at).getTime() < SOLD_VISIBLE_DAYS * 24 * 60 * 60 * 1000;
}

export function listingWhatsappText(listing: ListingCore) {
  return `سلام، شفت الإعلان ديالك فقهوتي: ${listingTitle(listing)} ${[listing.brand, listing.model].filter(Boolean).join(" ")} بـ ${formatPrice(listing.price_mad)} درهم. واش مازال متوفر؟`;
}

/** Maps a database refusal to the message shown to the seller. */
export function listingErrorMessage(message: string | undefined): string {
  if (message?.includes("active_limit")) return `وصلتي الحد ديال ${MAX_ACTIVE_LISTINGS} إعلان نشط. علّم شي إعلان بـ"تباعت" ولا حذفو.`;
  if (message?.includes("daily_limit")) return `وصلتي الحد ديال ${MAX_DAILY_LISTINGS} إعلانات جداد فالنهار. عاود غدا.`;
  if (message?.includes("warranty_technician_only")) return "الضمانة خاصة بالتقنيين فقط.";
  if (message?.includes("phone_required")) return "زيد رقم الواتساب ديالك باش الزبون يتواصل معاك.";
  if (message?.includes("phone_consent_required")) return "الرقم ديالك مخبّي. وافق باش الزبناء ديال هاد الإعلان يقدرو ياخدوه.";
  if (message?.includes("groups_required")) return "اختار عدد الرؤوس ديال الماكينة.";
  if (message?.includes("invalid_photo")) return "كاين مشكل فالتصاور. حيدهم وعاود زيدهم.";
  if (message?.includes("hidden_by_admin")) return "هاد الإعلان مخبّي من طرف الإدارة.";
  return "تعذر حفظ الإعلان. عاود المحاولة.";
}

const PHOTO_NAME = /^photo-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$/;
/** A listing photo is only ever served from its seller's folder for that listing. */
export function listingPhotoName(ownerId: string, listingId: string, path: string): string | null {
  const prefix = `${ownerId}/${listingId}/`;
  if (!path.startsWith(prefix)) return null;
  const name = path.slice(prefix.length);
  return PHOTO_NAME.test(name) ? name : null;
}
export function listingPhotoUrl(listing: { id: string; owner_id: string }, path: string | undefined): string | null {
  const name = path ? listingPhotoName(listing.owner_id, listing.id, path) : null;
  return name ? `/api/public/media/souk-photo?id=${encodeURIComponent(listing.id)}&name=${encodeURIComponent(name)}` : null;
}

export type PublicListing = ListingCore & {
  id: string; owner_id: string; condition: SoukCondition; description: string; city: string; photos: string[];
  status: "active" | "sold"; sold_at: string | null; created_at: string; updated_at: string; warranty_months: WarrantyMonths | null;
  seller_name: string; seller_type: SellerType; seller_city: string | null; seller_profession: string | null; seller_is_professional: boolean; seller_has_phone: boolean;
};
export const PUBLIC_LISTING_COLUMNS = "id,owner_id,kind,brand,model,groups,condition,description,city,price_mad,photos,status,sold_at,created_at,updated_at,warranty_months,seller_name,seller_type,seller_city,seller_profession,seller_is_professional,seller_has_phone";

export function relativeDate(iso: string, now = Date.now()) {
  const days = Math.floor((now - new Date(iso).getTime()) / 86_400_000);
  if (days <= 0) return "تنشر اليوم";
  if (days === 1) return "تنشر البارح";
  if (days === 2) return "تنشر قبل يومين";
  if (days <= 10) return `تنشر قبل ${days} أيام`;
  return `تنشر ${new Date(iso).toLocaleDateString("ar-MA")}`;
}
