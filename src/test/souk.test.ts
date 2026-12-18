import { beforeEach, describe, expect, it, vi } from "vitest";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));

import {
  MAX_ACTIVE_LISTINGS, MAX_DAILY_LISTINGS, MAX_LISTING_PHOTOS, WARRANTY_NOTE, brandsFor, canOfferWarranty, isPubliclyVisible,
  listingErrorMessage, listingPhotoName, listingPhotoUrl, listingTitle, listingWhatsappText, sellerType,
} from "@/lib/souk";
import { DAILY_SELLER_LIMIT, revealListingPhone, sellerContactMessages } from "@/lib/souk-contact";
import { showsBottomNav } from "@/components/BottomNav";

beforeEach(() => vi.clearAllMocks());

describe("seller type comes from the account", () => {
  it("is تقني only for a seeker whose profession is coffee-machine technician", () => {
    expect(sellerType({ account_type: "seeker", profession: "تقني آلات القهوة" })).toBe("technician");
    expect(sellerType({ account_type: "seeker", profession: "بارستا" })).toBe("user");
    expect(sellerType({ account_type: "owner", profession: "تقني آلات القهوة" })).toBe("owner");
  });
  it("is صاحب مشروع for owners and مستخدم for every other account", () => {
    expect(sellerType({ account_type: "owner", profession: null })).toBe("owner");
    expect(sellerType({ account_type: null, profession: null })).toBe("user");
    expect(sellerType(null)).toBe("user");
  });
});

describe("warranty", () => {
  it("is offered by technicians only", () => {
    expect(canOfferWarranty("technician")).toBe(true);
    expect(canOfferWarranty("owner")).toBe(false);
    expect(canOfferWarranty("user")).toBe(false);
  });
  it("carries the seller-responsibility notice", () => {
    expect(WARRANTY_NOTE).toBe("الضمانة على مسؤولية البائع، المنصة ماعندهاش دخل فيها");
  });
});

describe("sold listings", () => {
  const now = new Date("2026-12-18T12:00:00Z").getTime();
  it("stay visible for 7 days, then disappear", () => {
    expect(isPubliclyVisible({ status: "sold", sold_at: "2026-12-12T12:00:00Z" }, now)).toBe(true);
    expect(isPubliclyVisible({ status: "sold", sold_at: "2026-12-11T11:59:00Z" }, now)).toBe(false);
  });
  it("active listings are visible and admin-hidden ones are not", () => {
    expect(isPubliclyVisible({ status: "active" }, now)).toBe(true);
    expect(isPubliclyVisible({ status: "hidden_by_admin" }, now)).toBe(false);
  });
});

describe("limits", () => {
  it("allow 20 active listings, 5 new per day and 6 photos", () => {
    expect(MAX_ACTIVE_LISTINGS).toBe(20);
    expect(MAX_DAILY_LISTINGS).toBe(5);
    expect(MAX_LISTING_PHOTOS).toBe(6);
    expect(listingErrorMessage("active_limit")).toContain("20");
    expect(listingErrorMessage("daily_limit")).toContain("5");
  });
  it("explain a refused warranty", () => {
    expect(listingErrorMessage("warranty_technician_only")).toContain("التقنيين");
  });
});

describe("brands and titles", () => {
  it("offer machine brands for machines and grinder brands for grinders", () => {
    expect(brandsFor("machine")).toContain("La Marzocco");
    expect(brandsFor("machine")).toContain("Jura");
    expect(brandsFor("machine")).not.toContain("Mazzer");
    expect(brandsFor("grinder")).toEqual(expect.arrayContaining(["Mazzer", "Eureka"]));
    expect(brandsFor("grinder")).not.toContain("Faema");
  });
  it("name the listing in the title and in the WhatsApp message", () => {
    const listing = { kind: "machine" as const, groups: 2, brand: "La Marzocco", model: "Linea", price_mad: 42000 };
    expect(listingTitle(listing)).toBe("ماكينة قهوة 2 رؤوس");
    expect(listingTitle({ kind: "grinder", groups: null })).toBe("طحانة قهوة");
    expect(listingWhatsappText(listing)).toContain("La Marzocco Linea");
    expect(listingWhatsappText(listing)).toContain("42 000 درهم");
  });
});

describe("photos", () => {
  const owner = "11111111-1111-4111-8111-111111111111";
  const id = "22222222-2222-4222-8222-222222222222";
  const name = "photo-33333333-3333-4333-8333-333333333333.jpg";
  it("are served only from the seller's folder for that listing", () => {
    expect(listingPhotoName(owner, id, `${owner}/${id}/${name}`)).toBe(name);
    expect(listingPhotoName(owner, id, `${id}/${id}/${name}`)).toBeNull();
    expect(listingPhotoName(owner, id, `${owner}/${id}/../${name}`)).toBeNull();
    expect(listingPhotoUrl({ id, owner_id: owner }, `${owner}/other/${name}`)).toBeNull();
  });
  it("use the media route, never a storage link", () => {
    expect(listingPhotoUrl({ id, owner_id: owner }, `${owner}/${id}/${name}`)).toBe(`/api/public/media/souk-photo?id=${id}&name=${name}`);
  });
});

describe("seller contact", () => {
  it("fetches the number of exactly one listing's seller per request", async () => {
    rpc.mockResolvedValue({ data: "0612345678", error: null });
    expect(await revealListingPhone("listing-1")).toEqual({ ok: true, phone: "0612345678" });
    expect(rpc).toHaveBeenCalledExactlyOnceWith("reveal_listing_phone", { _listing_id: "listing-1" });
  });
  it("gives no number past 20 sellers a day or to signed-out visitors", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "daily_limit" } });
    expect(await revealListingPhone("listing-21")).toEqual({ ok: false, reason: "limit" });
    expect(DAILY_SELLER_LIMIT).toBe(20);
    expect(sellerContactMessages.limit).toContain("20");
    rpc.mockResolvedValue({ data: null, error: { message: "sign_in_required" } });
    expect(await revealListingPhone("listing-1")).toEqual({ ok: false, reason: "sign_in" });
  });
});

describe("mobile bottom bar", () => {
  it("shows on the main public pages and not where another bottom action exists", () => {
    for (const path of ["/", "/seekers", "/souk", "/account", "/souk/seller/abc"]) expect(showsBottomNav(path)).toBe(true);
    for (const path of ["/auth", "/tech", "/souk/new", "/souk/abc", "/admin/moderation"]) expect(showsBottomNav(path)).toBe(false);
  });
});
