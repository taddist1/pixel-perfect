export type DistributorProfile = {
  company_name?: string | null;
  distribution_products?: string | null;
  distribution_brands?: string | null;
  distribution_areas?: string | null;
  order_terms?: string | null;
  product_photos?: string[] | null;
};

export const distributorFields = [
  { key: "company_name", label: "اسم الشركة", placeholder: "اسم الشركة أو الاسم التجاري" },
  { key: "distribution_products", label: "المنتجات المتوفرة", placeholder: "حبوب القهوة، قهوة مطحونة، كبسولات…" },
  { key: "distribution_brands", label: "العلامات المتوفرة", placeholder: "أسماء العلامات التجارية التي توزّعها" },
  { key: "distribution_areas", label: "مناطق التوزيع", placeholder: "المدن والأحياء التي يشملها التوصيل" },
  { key: "order_terms", label: "شروط الطلب", placeholder: "أقل كمية، الأسعار أو طلب عرض ثمن، الدفع، مدة التوصيل ومصاريفه" },
] as const;

export function isCoffeeDistributor(profession: string | null | undefined) {
  return profession?.trim() === "موزع القهوة" || profession?.trim() === "موزّع القهوة";
}

export function normalizeDistributorProfile(profile: DistributorProfile): DistributorProfile {
  return Object.fromEntries(distributorFields.map(({ key }) => [key, profile[key]?.trim() || null]));
}