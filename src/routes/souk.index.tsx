import { siteUrl } from "@/lib/site";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { Search, ShieldCheck, Wrench } from "lucide-react";
import { AddListingButton } from "@/components/souk/AddListingButton";
import { CoffeeSection } from "@/components/souk/CoffeeSection";
import { ListingCard } from "@/components/souk/ListingCard";
import { NewListingCard } from "@/components/souk/NewListingCard";
import { SoukHeader } from "@/components/souk/SoukHeader";
import { SoukRulesLink } from "@/components/souk/SoukRules";
import { readLocalPreference } from "@/lib/browser-storage";
import { OTHER_BRAND, brandsFor, conditionLabels, conditions, isCondition, isKind, isSellerType, knownBrands, sellerLabels, sellerTypes, type SellerType, type SoukCondition, type SoukKind } from "@/lib/souk";
import { SOUK_PAGE_SIZE, fetchSoukListings, type SoukFilters } from "@/lib/souk-queries";
import { isCoffeeKind, soukSectionLabels, soukSections, type CoffeeKind } from "@/lib/souk-coffee";
import { useCoffeeAccess } from "@/lib/souk-coffee-queries";
import { fetchNewListings } from "@/lib/souk-new-queries";
import { useCities } from "@/lib/use-cities";

const T = "سوق الماكينات المستعملة — قهوتي";
const D = "ماكينات قهوة وطحانات مستعملة للبيع فالمغرب من التقنيين وأصحاب المشاريع. شوف التصاور والثمن وتواصل مع البائع فالواتساب.";
const ALL = "all";

type Search = { sec?: "new" | "coffee"; ck?: CoffeeKind; tab?: SoukKind; city?: string; brand?: string; min?: number; max?: number; cond?: SoukCondition; seller?: SellerType; q?: string };
const text = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim().slice(0, 60) : undefined);
const price = (value: unknown) => {
  const n = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : undefined;
};

export const Route = createFileRoute("/souk/")({
  staticData: { sitemap: true },
  validateSearch: (search: Record<string, unknown>): Search => {
    const city = text(search["city"]); const brand = text(search["brand"]); const q = text(search["q"]);
    const min = price(search["min"]); const max = price(search["max"]);
    return {
      ...(search["sec"] === "new" ? { sec: "new" as const } : search["sec"] === "coffee" ? { sec: "coffee" as const } : {}),
      ...(isCoffeeKind(search["ck"]) ? { ck: search["ck"] } : {}),
      ...(isKind(search["tab"]) ? { tab: search["tab"] } : {}),
      ...(city ? { city } : {}), ...(brand ? { brand } : {}), ...(q ? { q } : {}),
      ...(min != null ? { min } : {}), ...(max != null ? { max } : {}),
      ...(isCondition(search["cond"]) ? { cond: search["cond"] } : {}),
      ...(isSellerType(search["seller"]) ? { seller: search["seller"] } : {}),
    };
  },
  head: () => ({
    meta: [
      { title: T }, { name: "description", content: D },
      { property: "og:title", content: T }, { property: "og:description", content: D },
      { property: "og:type", content: "website" }, { property: "og:url", content: siteUrl("/souk") }, { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Souk,
});

const priceRanges: [string, number | undefined, number | undefined][] = [
  ["أقل من 5 000", undefined, 5000], ["5 000 – 15 000", 5000, 15000], ["15 000 – 30 000", 15000, 30000], ["أكثر من 30 000", 30000, undefined],
];
const select = "h-10 max-w-full rounded-full border bg-card px-3 text-sm font-bold";

function Souk() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const cities = useCities();
  const [savedCity, setSavedCity] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [term, setTerm] = useState(search.q ?? "");

  // The visitor's saved city applies until they choose another one.
  useEffect(() => { setSavedCity(readLocalPreference("qahwati_city")); setReady(true); }, []);

  const set = (patch: Partial<Record<keyof Search, string | number | undefined>>) =>
    navigate({ to: ".", search: (prev) => Object.fromEntries(Object.entries({ ...prev, ...patch }).filter(([, v]) => v !== undefined && v !== "")) as Search, replace: true });

  const isNew = search.sec === "new";
  const isCoffee = search.sec === "coffee";
  const coffeeAccess = useCoffeeAccess();
  const sections = soukSections(coffeeAccess === "allowed");
  const city = search.city === ALL ? undefined : search.city ?? (savedCity && cities.includes(savedCity) ? savedCity : undefined);
  const filters: SoukFilters = { kind: search.tab, city, brand: search.brand, min: search.min, max: search.max, condition: search.cond, seller: search.seller, q: search.q };
  const query = useInfiniteQuery({
    queryKey: ["souk", "list", filters],
    queryFn: ({ pageParam }) => fetchSoukListings(filters, pageParam),
    initialPageParam: 0,
    getNextPageParam: (last, pages) => {
      const loaded = pages.reduce((sum, page) => sum + page.rows.length, 0);
      return last.rows.length === SOUK_PAGE_SIZE && loaded < last.count ? loaded : undefined;
    },
    enabled: ready && !isNew && !isCoffee,
  });
  const fresh = useQuery({ queryKey: ["souk", "new", search.tab ?? "all"], queryFn: () => fetchNewListings(search.tab), enabled: isNew });
  const rows = query.data?.pages.flatMap((page) => page.rows) ?? [];
  const count = query.data?.pages[0]?.count;
  const brands = search.tab ? brandsFor(search.tab) : knownBrands;
  const range = priceRanges.findIndex(([, min, max]) => min === search.min && max === search.max);

  return (
    <div className="min-h-screen bg-muted pb-24">
      <SoukHeader>
        <form onSubmit={(e) => { e.preventDefault(); set({ q: term.trim() || undefined }); }} className="mt-3 flex items-center gap-2 rounded-xl bg-card px-3 text-foreground">
          <Search aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
          <input value={term} onChange={(e) => setTerm(e.target.value)} type="search" maxLength={60} aria-label="قلّب فالسوق" placeholder="قلّب على ماكينة ولا طحانة..." className="h-11 min-w-0 flex-1 bg-transparent outline-hidden" />
        </form>
      </SoukHeader>

      <main className="mx-auto max-w-3xl px-4 py-5">
        <div role="tablist" aria-label="قسم المتجر" className={`grid gap-2 rounded-2xl border bg-card p-1.5 ${sections.length === 3 ? "grid-cols-3" : "grid-cols-2"}`}>
          {sections.map((section) => {
            const value = section === "used" ? undefined : section;
            return (
              <button key={section} role="tab" aria-selected={search.sec === value} onClick={() => set({ sec: value })}
                className={`rounded-xl px-1 py-2.5 font-black ${sections.length === 3 ? "text-sm sm:text-lg" : "text-lg"} ${search.sec === value ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>{soukSectionLabels[section]}</button>
            );
          })}
        </div>

        <h1 className="mt-4 text-2xl font-black">{isCoffee ? "منتوجات القهوة" : isNew ? "آلات جديدة" : "سوق الماكينات المستعملة"}</h1>
        {isCoffee ? <p className="mt-1 text-sm text-muted-foreground">قهوة حبوب ومطحونة وكبسولات من شركات التوزيع. قسم خاص بالموزعين والتقنيين. بلا ثمن فالصفحة: الثمن بالتراضي فالواتساب.</p> : isNew ? <p className="mt-1 text-sm text-muted-foreground">ماكينات وطحانات جديدة من شركات التوزيع. بلا ثمن فالصفحة: طلب عرض ثمن نيشان من الشركة فالواتساب.</p> : <>
        <p className="mt-1 text-sm text-muted-foreground">ماكينات وطحانات مستعملة من التقنيين وأصحاب المشاريع والمستخدمين</p>
        <p className="mt-1 text-sm">الإعلانات كتراجعها إدارة قهوتي · <SoukRulesLink /></p>
        </>}

        {!isNew && !isCoffee && <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 rounded-2xl border border-primary/30 bg-secondary px-4 py-3 text-sm font-bold text-primary">
          <span className="flex items-center gap-1.5"><ShieldCheck aria-hidden="true" className="size-4 shrink-0" />كل بائع مصنف وعندو حساب</span>
          <span className="flex items-center gap-1.5"><Wrench aria-hidden="true" className="size-4 shrink-0" />الضمانة على مسؤولية البائع</span>
        </div>}

        {!isCoffee && <div role="tablist" aria-label="نوع الإعلان" className="mt-4 flex flex-wrap gap-2">
          {([[undefined, "الكل"], ["machine", "ماكينات القهوة"], ["grinder", "طحانات"]] as const).map(([value, label]) => (
            <button key={label} role="tab" aria-selected={search.tab === value} onClick={() => set({ tab: value, brand: undefined })}
              className={`rounded-full border px-5 py-2 font-black ${search.tab === value ? "border-primary bg-primary text-primary-foreground" : "bg-card"}`}>{label}</button>
          ))}
        </div>}

        {isCoffee ? (
          <CoffeeSection access={coffeeAccess} kind={search.ck} city={search.city === ALL ? undefined : search.city} cities={cities}
            onKind={(ck) => set({ ck })} onCity={(value) => set({ city: value })} />
        ) : isNew ? (
          fresh.isError ? <p role="alert" className="mt-6 rounded-2xl border bg-card p-8 text-center">تعذر تحميل الإعلانات. عاود المحاولة بعد قليل.</p>
          : fresh.isPending ? <p className="mt-6 p-8 text-center text-muted-foreground">جاري التحميل…</p>
          : fresh.data.length === 0 ? <p className="mt-6 rounded-2xl border bg-card p-8 text-center font-bold">ما كاين حتى آلة جديدة معروضة دابا.</p>
          : <>
            <p className="mt-4 text-sm text-muted-foreground">{fresh.data.length} إعلان</p>
            <div className="mt-3 grid gap-4">{fresh.data.map((listing) => <NewListingCard key={listing.id} listing={listing} />)}</div>
          </>
        ) : <>
        <div className="mt-3 flex flex-wrap gap-2">
          <select aria-label="المدينة" value={city ?? ALL} onChange={(e) => set({ city: e.target.value })} className={`${select} ${city ? "border-primary text-primary" : ""}`}>
            <option value={ALL}>كل المدن</option>
            {cities.map((c) => <option key={c}>{c}</option>)}
            {city && !cities.includes(city) && <option>{city}</option>}
          </select>
          <select aria-label="الماركة" value={search.brand ?? ""} onChange={(e) => set({ brand: e.target.value || undefined })} className={select}>
            <option value="">الماركة</option>
            {brands.map((b) => <option key={b}>{b}</option>)}
            <option>{OTHER_BRAND}</option>
          </select>
          <select aria-label="الثمن" value={range} onChange={(e) => { const r = priceRanges[Number(e.target.value)]; set({ min: r?.[1], max: r?.[2] }); }} className={select}>
            <option value={-1}>الثمن</option>
            {priceRanges.map(([label], i) => <option key={label} value={i}>{label} درهم</option>)}
          </select>
          <select aria-label="الحالة" value={search.cond ?? ""} onChange={(e) => set({ cond: e.target.value || undefined })} className={select}>
            <option value="">الحالة</option>
            {conditions.map((c) => <option key={c} value={c}>{conditionLabels[c]}</option>)}
          </select>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-sm font-black">البائع:</span>
          {([undefined, ...sellerTypes] as const).map((value) => (
            <button key={value ?? "all"} aria-pressed={search.seller === value} onClick={() => set({ seller: value })}
              className={`rounded-full border px-3 py-1.5 text-sm font-bold ${search.seller === value ? "border-primary bg-secondary text-primary" : "bg-card"}`}>{value ? sellerLabels[value] : "الكل"}</button>
          ))}
        </div>

        <div className="mt-4 flex items-center justify-between text-sm">
          <span className="text-muted-foreground">{count != null ? `${count} إعلان` : ""}</span>
          <span className="font-bold text-primary">ترتيب: الجديد</span>
        </div>

        {query.isError ? <p role="alert" className="mt-6 rounded-2xl border bg-card p-8 text-center">تعذر تحميل الإعلانات. عاود المحاولة بعد قليل.</p>
          : !ready || query.isPending ? <p className="mt-6 p-8 text-center text-muted-foreground">جاري التحميل…</p>
          : rows.length === 0 ? (
            <div className="mt-6 rounded-2xl border bg-card p-8 text-center">
              <p className="font-bold">ما كاين حتى إعلان مطابق دابا{city ? ` ف${city}` : ""}.</p>
              {city && <button onClick={() => set({ city: ALL })} className="mt-4 rounded-full bg-primary px-5 py-2 text-sm font-bold text-primary-foreground">شوف كل المدن</button>}
            </div>
          ) : (
            <div className="mt-3 grid gap-4">
              {rows.map((listing) => <ListingCard key={listing.id} listing={listing} />)}
              {query.hasNextPage && <button onClick={() => query.fetchNextPage()} disabled={query.isFetchingNextPage} className="mx-auto rounded-full border bg-card px-6 py-2 font-bold disabled:opacity-60">{query.isFetchingNextPage ? "…" : "شوف المزيد"}</button>}
            </div>
          )}
        </>}
      </main>
      {!isNew && !isCoffee && <AddListingButton />}
    </div>
  );
}
