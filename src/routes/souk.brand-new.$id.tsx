import { createFileRoute, Link, notFound, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Building2, ChevronRight, MapPin } from "lucide-react";
import { newBadge } from "@/components/souk/NewListingCard";
import { QuoteButton } from "@/components/souk/QuoteButton";
import { ShareButtons } from "@/components/ShareButtons";
import { SITE, siteUrl } from "@/lib/site";
import { brandModel, kindLabels, listingTitle } from "@/lib/souk";
import { newListingLabel, newListingPhotoUrl } from "@/lib/souk-new";
import { recordNewListingView } from "@/lib/souk-new-queries";
import { getNewListing } from "@/lib/souk.functions";

export const Route = createFileRoute("/souk/brand-new/$id")({
  staticData: { sitemap: true },
  loader: async ({ params }) => {
    if (!/^[0-9a-f-]{36}$/i.test(params.id)) throw notFound();
    const listing = await getNewListing({ data: { id: params.id } });
    if (!listing) throw notFound();
    return listing;
  },
  head: ({ loaderData }) => {
    if (!loaderData) return { meta: [{ title: "آلة جديدة فالمتجر — قهوتي" }, { name: "robots", content: "noindex" }] };
    const title = `${newListingLabel(loaderData)} جديدة من ${loaderData.company_name} | قهوتي`;
    const description = `${listingTitle(loaderData)} جديدة ${brandModel(loaderData)} من ${loaderData.company_name} ف${loaderData.company_city}. طلب عرض ثمن نيشان فالواتساب.`;
    const photo = newListingPhotoUrl(loaderData.id, loaderData.photos[0]);
    return {
      meta: [
        { title }, { name: "description", content: description },
        { property: "og:title", content: title }, { property: "og:description", content: description },
        { property: "og:type", content: "website" }, { property: "og:url", content: siteUrl(`/souk/brand-new/${loaderData.id}`) },
        { name: "twitter:card", content: "summary_large_image" },
        ...(photo ? [{ property: "og:image", content: SITE + photo }, { name: "twitter:image", content: SITE + photo }] : []),
      ],
    };
  },
  notFoundComponent: () => (
    <main className="p-10 text-center">
      <p className="font-bold">هاد الإعلان ما بقاش متاح.</p>
      <Link to="/souk" search={{ sec: "new" }} className="mt-4 inline-block rounded-full bg-primary px-5 py-2 font-bold text-primary-foreground">شوف الآلات الجديدة</Link>
    </main>
  ),
  errorComponent: NewListingError,
  component: NewListingPage,
});

function NewListingError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <main className="p-10 text-center">
      <p role="alert" className="font-bold">تعذر تحميل الإعلان.</p>
      <button onClick={() => { void router.invalidate(); reset(); }} className="mt-4 rounded-full bg-primary px-5 py-2 font-bold text-primary-foreground">عاود المحاولة</button>
    </main>
  );
}

function NewListingPage() {
  const listing = Route.useLoaderData();
  const [index, setIndex] = useState(0);
  useEffect(() => { recordNewListingView(listing.id); }, [listing.id]);
  const photos = listing.photos.flatMap((path) => { const url = newListingPhotoUrl(listing.id, path); return url ? [url] : []; });
  const specs: [string, string][] = [
    ["النوع", kindLabels[listing.kind]], ["الماركة", listing.brand],
    ...(listing.model ? [["الموديل", listing.model] as [string, string]] : []),
    ...(listing.groups ? [["عدد الرؤوس", String(listing.groups)] as [string, string]] : []),
    ["الشركة", listing.company_name], ["المدينة", listing.company_city],
  ];
  const box = "rounded-2xl border bg-card p-4";
  return (
    <div className="min-h-screen bg-muted pb-28">
      <div className="mx-auto max-w-3xl">
        <div className="relative border-b-4 border-accent bg-muted">
          <div dir="ltr" onScroll={(e) => setIndex(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))}
            className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none]">
            {photos.map((url, i) => (
              <img key={url} src={url} alt={`${newListingLabel(listing)} — تصويرة ${i + 1}`} width={1024} height={768}
                {...(i === 0 ? { fetchPriority: "high" as const } : { loading: "lazy" as const })} decoding="async"
                className="aspect-[4/3] w-full shrink-0 snap-center object-cover" />
            ))}
          </div>
          <Link to="/souk" search={{ sec: "new" }} aria-label="رجوع للآلات الجديدة" className="absolute end-3 top-3 grid size-10 place-items-center rounded-full bg-card shadow"><ChevronRight aria-hidden="true" /></Link>
          <span className="absolute bottom-3 start-3 rounded-md bg-foreground/75 px-2 py-0.5 text-sm font-bold text-background" dir="ltr">{Math.min(index + 1, photos.length)}/{photos.length}</span>
        </div>
        <main className="space-y-4 px-4 py-5">
          <div>
            <h1 className="text-2xl font-black">{listingTitle(listing)}</h1>
            <p dir="ltr" className="text-end text-lg text-muted-foreground">{brandModel(listing)}</p>
            <p className="mt-2"><span className={newBadge}>جديد</span></p>
            <p className="mt-3 text-lg font-black text-primary">الثمن: طلب عرض ثمن من الشركة</p>
            <p className="mt-1 flex items-center gap-1 text-sm text-muted-foreground"><MapPin aria-hidden="true" className="size-4 shrink-0" />{listing.company_city}</p>
          </div>

          <dl className={`${box} divide-y`}>
            {specs.map(([label, value]) => (
              <div key={label} className="grid grid-cols-2 gap-3 py-2.5">
                <dt className="text-muted-foreground">{label}</dt><dd dir="auto" className="break-words text-start font-black">{value}</dd>
              </div>
            ))}
          </dl>

          {listing.description && <section className={box}><h2 className="font-black">الوصف</h2><p className="mt-2 whitespace-pre-line leading-7 text-muted-foreground">{listing.description}</p></section>}

          <section className={`${box} flex items-center gap-3`}>
            <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-full bg-secondary text-primary"><Building2 /></span>
            <div className="min-w-0">
              <p dir="auto" className="break-words text-start font-black">{listing.company_name}</p>
              <p className="text-xs text-muted-foreground">شركة · {listing.company_city}</p>
              <p className="mt-1 text-xs text-muted-foreground">الثمن والضمانة والتوصيل على مسؤولية الشركة؛ الاتفاق كيكون معاها نيشان.</p>
            </div>
          </section>

          <ShareButtons url={`${SITE}/souk/brand-new/${listing.id}`} text={`${newListingLabel(listing)} جديدة — ${listing.company_name}`} />
        </main>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t bg-card px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3">
        <div className="mx-auto max-w-3xl">
          <QuoteButton listing={listing} className="flex w-full items-center justify-center gap-2 rounded-xl bg-whatsapp py-3.5 text-lg font-black text-whatsapp-foreground" />
        </div>
      </div>
    </div>
  );
}
