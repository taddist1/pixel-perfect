import { Armchair, Coffee, Cog, Monitor, Sparkles, Wrench, type LucideIcon } from "lucide-react";

export const soukStoreKeys = ["used", "new", "coffee", "parts", "equipment", "software"] as const;
export type SoukStoreKey = (typeof soukStoreKeys)[number];
export type SoukStoreStatus = "active" | "soon";
export type SoukStoreAudience = "all" | "pros_only";

export type SoukStore = {
  key: SoukStoreKey;
  name: string;
  icon: LucideIcon;
  description: string;
  href: string;
  status: SoukStoreStatus;
  audience: SoukStoreAudience;
};

/** Adding a future store is one new entry here; the portal renders it automatically. */
export const soukStores = [
  {
    key: "used",
    name: "الآلات المستعملة",
    icon: Wrench,
    description: "ماكينات وطحانات مستعملة من بائعين عندهم حساب.",
    href: "/souk?sec=used",
    status: "active",
    audience: "all",
  },
  {
    key: "new",
    name: "الآلات الجديدة",
    icon: Sparkles,
    description: "ماكينات وطحانات جديدة من شركات التوزيع.",
    href: "/souk?sec=new",
    status: "active",
    audience: "all",
  },
  {
    key: "coffee",
    name: "منتوجات القهوة",
    icon: Coffee,
    description: "قهوة حبوب ومطحونة وكبسولات من شركات التوزيع.",
    href: "/souk?sec=coffee",
    status: "active",
    audience: "pros_only",
  },
  {
    key: "parts",
    name: "قطع الغيار",
    icon: Cog,
    description: "قطع غيار لماكينات وطحانات القهوة.",
    href: "/souk?sec=parts",
    status: "soon",
    audience: "all",
  },
  {
    key: "equipment",
    name: "التجهيزات",
    icon: Armchair,
    description: "كراسي وطاولات وتجهيزات للمقهى.",
    href: "/souk?sec=equipment",
    status: "soon",
    audience: "all",
  },
  {
    key: "software",
    name: "برامج التسيير",
    icon: Monitor,
    description: "برامج لتسيير المقهى والمطعم.",
    href: "/souk?sec=software",
    status: "soon",
    audience: "all",
  },
] as const satisfies readonly SoukStore[];

export type SoukStoreCounts = Record<SoukStoreKey, number>;
export type SoukStoreSearch = { sec: string };

/** Keeps the configured href as the source of the section link. */
export function soukStoreSearch(store: Pick<SoukStore, "key" | "href">): SoukStoreSearch {
  const section = new URL(store.href, "https://souk.local").searchParams.get("sec");
  if (section) return { sec: section };
  throw new Error(`souk_store_without_section:${store.key}`);
}

export function canSeeSoukStore(store: Pick<SoukStore, "audience">, coffeeAllowed: boolean): boolean {
  return store.audience === "all" || coffeeAllowed;
}

export function canOpenSoukStore(store: Pick<SoukStore, "status">, count: number | undefined): boolean {
  return store.status === "active" && count !== 0;
}
