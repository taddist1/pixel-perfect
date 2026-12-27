import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Building2, ChevronRight, MapPin } from "lucide-react";
import { CoffeeQuoteButton, CoffeeRestricted } from "@/components/souk/CoffeeProductCard";
import { coffeeKindLabels, roastLabels } from "@/lib/souk-coffee";
import { fetchCoffeeProduct, recordCoffeeProductView, useCoffeeAccess } from "@/lib/souk-coffee-queries";

const T = "منتوجات القهوة — قهوتي";
const D = "قسم منتوجات القهوة فمتجر قهوتي، خاص بالموزعين والتقنيين.";

// Private section: the page is read in the browser as the signed-in account, never listed for search engines.
export const Route = createFileRoute("/souk/coffee/$id")({
  staticData: { sitemap: false },
  head: () => ({ meta: [
    { title: T }, { name: "description", content: D }, { name: "robots", content: "noindex" },
    { property: "og:title", content: T }, { property: "og:description", content: D },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: CoffeeProductPage,
});

function CoffeeProductPage() {
  const { id } = Route.useParams();
  const access = useCoffeeAccess();
  const allowed = access === "allowed";
  const query = useQuery({ queryKey: ["souk", "coffee", "one", id], queryFn: () => fetchCoffeeProduct(id), enabled: allowed });
  const [index, setIndex] = useState(0);
  const found = query.data?.product.id;
  useEffect(() => { if (found) recordCoffeeProductView(found); }, [found]);

  const shell = (body: React.ReactNode) => <div className="min-h-screen bg-muted pb-24"><main className="mx-auto max-w-3xl px-4 py-5">{body}</main></div>;
  if (access === "loading" || (allowed && query.isPending)) return shell(<p className="p-8 text-center text-muted-foreground">جاري التحميل…</p>);
  if (!allowed) return shell(<CoffeeRestricted access={access} />);
  if (query.isError) return shell(
    <div className="mt-6 rounded-2xl border bg-card p-8 text-center">
      <p role="alert" className="font-bold">تعذر تحميل المنتوج.</p>
      <button onClick={() => void query.refetch()} className="mt-4 rounded-full bg-primary px-5 py-2 font-bold text-primary-foreground">عاود المحاولة</button>
    </div>,
  );
  if (!query.data) return shell(
    <div className="mt-6 rounded-2xl border bg-card p-8 text-center">
      <p className="font-bold">هاد المنتوج ما بقاش متاح.</p>
      <Link to="/souk" search={{ sec: "coffee" }} className="mt-4 inline-block rounded-full bg-primary px-5 py-2 font-bold text-primary-foreground">شوف منتوجات القهوة</Link>
    </div>,
  );

  const { product, photos } = query.data;
  const specs: [string, string][] = [
    ["النوع", coffeeKindLabels[product.kind]], ["الوزن أو الكمية", product.quantity], ["أقل كمية للطلب", product.min_order],
    ...(product.origin ? [["الأصل / الخلطة", product.origin] as [string, string]] : []),
    ...(product.roast ? [["درجة التحميص", roastLabels[product.roast]] as [string, string]] : []),
    ["الشركة", product.company_name], ["المدينة", product.company_city],
  ];
  const box = "rounded-2xl border bg-card p-4";
  return (
    <div className="min-h-screen bg-muted pb-28">
      <div className="mx-auto max-w-3xl">
        <div className="relative border-b-4 border-accent bg-muted">
          <div dir="ltr" onScroll={(e) => setIndex(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))}
            className="flex min-h-40 snap-x snap-mandatory overflow-x-auto [scrollbar-width:none]">
            {photos.map((url, i) => (
              <img key={url} src={url} alt={`${product.name} — تصويرة ${i + 1}`} width={1024} height={768}
                {...(i === 0 ? { fetchPriority: "high" as const } : { loading: "lazy" as const })} decoding="async"
                className="aspect-[4/3] w-full shrink-0 snap-center object-cover" />
            ))}
          </div>
          <Link to="/souk" search={{ sec: "coffee" }} aria-label="رجوع لمنتوجات القهوة" className="absolute end-3 top-3 grid size-10 place-items-center rounded-full bg-card shadow"><ChevronRight aria-hidden="true" /></Link>
          {photos.length > 0 && <span className="absolute bottom-3 start-3 rounded-md bg-foreground/75 px-2 py-0.5 text-sm font-bold text-background" dir="ltr">{Math.min(index + 1, photos.length)}/{photos.length}</span>}
        </div>
        <main className="space-y-4 px-4 py-5">
          <div>
            <h1 dir="auto" className="break-words text-start text-2xl font-black">{product.name}</h1>
            <p className="mt-3 text-lg font-black text-primary">الثمن بالتراضي فالواتساب</p>
            <p className="mt-1 flex items-center gap-1 text-sm text-muted-foreground"><MapPin aria-hidden="true" className="size-4 shrink-0" />{product.company_city}</p>
          </div>

          <dl className={`${box} divide-y`}>
            {specs.map(([label, value]) => (
              <div key={label} className="grid grid-cols-2 gap-3 py-2.5">
                <dt className="text-muted-foreground">{label}</dt><dd dir="auto" className="break-words text-start font-black">{value}</dd>
              </div>
            ))}
          </dl>

          {product.description && <section className={box}><h2 className="font-black">الوصف</h2><p className="mt-2 whitespace-pre-line break-words leading-7 text-muted-foreground">{product.description}</p></section>}

          <section className={`${box} flex items-center gap-3`}>
            <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-full bg-secondary text-primary"><Building2 /></span>
            <div className="min-w-0">
              <p dir="auto" className="break-words text-start font-black">{product.company_name}</p>
              <p className="text-xs text-muted-foreground">شركة · {product.company_city}</p>
              <p className="mt-1 text-xs text-muted-foreground">الثمن والتوصيل والجودة على مسؤولية الشركة؛ الاتفاق كيكون معاها نيشان.</p>
            </div>
          </section>
        </main>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t bg-card px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3">
        <div className="mx-auto max-w-3xl">
          <CoffeeQuoteButton product={product} className="flex w-full items-center justify-center gap-2 rounded-xl bg-whatsapp py-3.5 text-lg font-black text-whatsapp-foreground" />
        </div>
      </div>
    </div>
  );
}
