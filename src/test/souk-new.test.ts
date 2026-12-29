import { beforeEach, describe, expect, it, vi } from "vitest";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));
import { moroccoToday, newListingErrorMessage, newListingPhotoUrl, normalizeCompanyWhatsapp, quoteWhatsappText, subscriptionState } from "@/lib/souk-new";
import { SOUK_RULES } from "@/lib/souk";
import { recordNewListingView } from "@/lib/souk-new-queries";

const company = { sub_start: "2026-12-01", sub_end: "2026-12-31" };

beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
});

describe("brand-new machines", () => {
  it("shows a company's listings only from the start date through the end date", () => {
    expect(subscriptionState(company, "2026-11-30")).toBe("upcoming");
    expect(subscriptionState(company, "2026-12-01")).toBe("active");
    expect(subscriptionState(company, "2026-12-31")).toBe("active");
    expect(subscriptionState(company, "2027-01-01")).toBe("expired");
  });

  it("brings the listings back when the admin extends the end date", () => {
    expect(subscriptionState({ ...company, sub_end: "2027-03-31" }, "2027-01-01")).toBe("active");
  });

  it("uses the Moroccan calendar day", () => {
    expect(moroccoToday(new Date("2026-12-27T23:30:00Z"))).toBe("2026-12-28");
  });

  it("writes a ready quote message with the machine and the company, and no price", () => {
    const text = quoteWhatsappText({ kind: "machine", groups: 2, brand: "Faema", model: "E61", company_name: "شركة الأطلس" });
    expect(text).toBe("سلام شركة الأطلس، شفت فقهوتي ماكينة قهوة 2 رؤوس جديدة: Faema E61. بغيت عرض ثمن من فضلكم.");
    expect(text).not.toContain("درهم");
  });

  it("stores company numbers as digits with the country code", () => {
    expect(normalizeCompanyWhatsapp("06 12 34 56 78")).toBe("212612345678");
    expect(normalizeCompanyWhatsapp("+212 612-345-678")).toBe("212612345678");
    expect(normalizeCompanyWhatsapp("1234")).toBeNull();
  });

  it("serves photos only from the listing's own new-machine folder", () => {
    const id = "11111111-1111-4111-8111-111111111111";
    const name = "photo-22222222-2222-4222-8222-222222222222.jpg";
    expect(newListingPhotoUrl(id, `new/${id}/${name}`)).toBe(`/api/public/media/souk-new-photo?id=${id}&name=${name}`);
    expect(newListingPhotoUrl(id, `someone/${id}/${name}`)).toBeNull();
  });

  it("explains the 10 active listings limit and the admin-only rule", () => {
    expect(newListingErrorMessage("company_active_limit")).toContain("10");
    expect(newListingErrorMessage('new row violates row-level security policy for table "souk_new_listings"')).toContain("غير المدير");
  });

  it("keeps 'used only' as a rule of the used section", () => {
    expect(SOUK_RULES).toContain("ماكينات وطحانات القهوة المستعملة فقط");
  });

  it("sends the view-count request once per listing and browser session", () => {
    const then = vi.fn();
    rpc.mockReturnValue({ then });
    recordNewListingView("listing-1");
    expect(rpc).toHaveBeenCalledExactlyOnceWith("record_new_listing_view", { _id: "listing-1" });
    expect(then).toHaveBeenCalledTimes(1);
    recordNewListingView("listing-1");
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(then).toHaveBeenCalledTimes(1);
  });
});
