import { describe, expect, it } from "vitest";
import { isCoffeeDistributor, normalizeDistributorProfile } from "@/lib/distributor-profile";

describe("coffee distributor profile", () => {
  it("recognizes the coffee distributor profession without enabling other professions", () => {
    expect(isCoffeeDistributor("موزع القهوة")).toBe(true);
    expect(isCoffeeDistributor("موزّع القهوة")).toBe(true);
    expect(isCoffeeDistributor("بارستا")).toBe(false);
    expect(isCoffeeDistributor(null)).toBe(false);
  });
  it("preserves the company, products, brands, areas and order terms for saving", () => {
    expect(normalizeDistributorProfile({
      company_name: " شركة البن ", distribution_products: " حبوب وكبسولات ",
      distribution_brands: " Lavazza ", distribution_areas: " الرباط وسلا ",
      order_terms: " أقل طلب 5 كيلو\nالتوصيل خلال يومين ",
    })).toEqual({
      company_name: "شركة البن", distribution_products: "حبوب وكبسولات",
      distribution_brands: "Lavazza", distribution_areas: "الرباط وسلا",
      order_terms: "أقل طلب 5 كيلو\nالتوصيل خلال يومين",
    });
  });
  it("allows existing profiles to leave the new details empty", () => {
    expect(normalizeDistributorProfile({ company_name: " " })).toEqual({
      company_name: null, distribution_products: null, distribution_brands: null,
      distribution_areas: null, order_terms: null,
    });
  });
});