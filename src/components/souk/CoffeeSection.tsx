import { useQuery } from "@tanstack/react-query";
import { CoffeeProductCard, CoffeeRestricted } from "@/components/souk/CoffeeProductCard";
import { coffeeKindLabels, coffeeKinds, type CoffeeKind } from "@/lib/souk-coffee";
import { fetchCoffeeProducts, type CoffeeAccess } from "@/lib/souk-coffee-queries";

const select = "h-10 max-w-full rounded-full border bg-card px-3 text-sm font-bold";
type Props = { access: CoffeeAccess; kind: CoffeeKind | undefined; city: string | undefined; cities: string[]; onKind: (kind: CoffeeKind | undefined) => void; onCity: (city: string | undefined) => void };

/** The coffee-products tab body: filters and cards for allowed accounts, a notice for everyone else. */
export function CoffeeSection({ access, kind, city, cities, onKind, onCity }: Props) {
  const allowed = access === "allowed";
  const query = useQuery({ queryKey: ["souk", "coffee", kind ?? "all", city ?? "all"], queryFn: () => fetchCoffeeProducts({ kind, city }), enabled: allowed });

  if (access === "loading") return <p className="mt-6 p-8 text-center text-muted-foreground">جاري التحميل…</p>;
  if (!allowed) return <CoffeeRestricted access={access} />;

  return (
    <>
      <div className="mt-4 flex flex-wrap gap-2">
        <select aria-label="نوع المنتوج" value={kind ?? ""} onChange={(e) => onKind((e.target.value || undefined) as CoffeeKind | undefined)} className={`${select} ${kind ? "border-primary text-primary" : ""}`}>
          <option value="">كل الأنواع</option>
          {coffeeKinds.map((k) => <option key={k} value={k}>{coffeeKindLabels[k]}</option>)}
        </select>
        <select aria-label="المدينة" value={city ?? ""} onChange={(e) => onCity(e.target.value || undefined)} className={`${select} ${city ? "border-primary text-primary" : ""}`}>
          <option value="">كل المدن</option>
          {cities.map((c) => <option key={c}>{c}</option>)}
          {city && !cities.includes(city) && <option>{city}</option>}
        </select>
      </div>
      {query.isError ? <p role="alert" className="mt-6 rounded-2xl border bg-card p-8 text-center">تعذر تحميل المنتوجات. عاود المحاولة بعد قليل.</p>
        : query.isPending ? <p className="mt-6 p-8 text-center text-muted-foreground">جاري التحميل…</p>
        : query.data.rows.length === 0 ? <p className="mt-6 rounded-2xl border bg-card p-8 text-center font-bold">ما كاين حتى منتوج دابا{kind || city ? " بهاد الاختيار" : ""}.</p>
        : <>
          <p className="mt-4 text-sm text-muted-foreground">{query.data.rows.length} منتوج</p>
          <div className="mt-3 grid gap-4">{query.data.rows.map((product) => <CoffeeProductCard key={product.id} product={product} photo={product.photos[0] ? query.data.thumbs[product.photos[0]] : undefined} />)}</div>
        </>}
    </>
  );
}
