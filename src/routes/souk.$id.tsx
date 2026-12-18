import { createFileRoute, Link, notFound, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { Check, ChevronRight, MapPin, Wrench } from "lucide-react";
import { ListingBadges } from "@/components/souk/ListingBadges";
import { ListingContact } from "@/components/souk/ListingContact";
import { ReportListing } from "@/components/souk/ReportListing";
import { SellerBadge } from "@/components/souk/SellerBadge";
import { AdminListingActions } from "@/components/souk/AdminListingActions";
import { ShareButtons } from "@/components/ShareButtons";
import { WARRANTY_NOTE, brandModel, conditionLabels, formatPrice, kindLabels, listingPhotoUrl, listingTitle, relativeDate, warrantyLabels, type PublicListing } from "@/lib/souk";
import { getSoukListing } from "@/lib/souk.functions";

const SITE = "https://kahwaty.online";

export const Route = createFileRoute("/souk/$id")({
  staticData: { sitemap: true },
  loader: async ({ params }) => {
    if (!/^[0-9a-f-]{36}$/i.test(params.id)) throw notFound();
    const listing = await getSoukListing({ data: { id: params.id } });
    if (!listing) throw notFound();
    return listing;
  },
  head: ({ loaderData }) => {
    if (!loaderData) return { meta: [{ title: "إعلان فالسوق — قهوتي" }, { name: "robots", content: "noindex" }] };
    const title = `${listingTitle(loaderData)} ${[loaderData.brand, loaderData.model].filter(Boolean).join(" ")} — ${formatPrice(loaderData.price_mad)} درهم ف${loaderData.city} | قهوتي`;
    const description = `${listingTitle(loaderData)} مستعملة للبيع ف${loaderData.city}: ${brandModel(loaderData)}، الحالة ${conditionLabels[loaderData.condition]}، الثمن ${formatPrice(loaderData.price_mad)} درهم. تواصل مع البائع فالواتساب.`;
    const photo = listingPhotoUrl(loaderData, loaderData.photos[0]);
    return {
      meta: [
        { title }, { name: "description", content: description },
        { property: "og:title", content: title }, { property: "og:description", content: description },
        { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
        ...(photo ? [{ property: "og:image", content: SITE + photo }, { name: "twitter:image", content: SITE + photo }] : []),
        ...(loaderData.status === "sold" ? [{ name: "robots", content: "noindex" }] : []),
      ],
    };
  },
  notFoundComponent: () => (
    <main className="p-10 text-center">
      <p className="font-bold">هاد الإعلان ما بقاش موجود.</p>
      <Link to="/souk" className="mt-4 inline-block rounded-full bg-primary px-5 py-2 font-bold text-primary-foreground">شوف السوق كامل</Link>
    </main>
  ),
  errorComponent: ListingError,
  component: ListingPage,
});

function ListingError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <main className="p-10 text-center">
      <p role="alert" className="font-bold">تعذر تحميل الإعلان.</p>
      <button onClick={() => { void router.invalidate(); reset(); }} className="mt-4 rounded-full bg-primary px-5 py-2 font-bold text-primary-foreground">عاود المحاولة</button>
    </main>
  );
}

function Gallery({ listing }: { listing: PublicListing }) {
  const [index, setIndex] = useState(0);
  const track = useRef<HTMLDivElement>(null);
  const photos = listing.photos.flatMap((path) => { const url = listingPhotoUrl(listing, path); return url ? [url] : []; });
  return (
    <div className="relative border-b-4 border-accent bg-muted">
      <div ref={track} dir="ltr" onScroll={(e) => setIndex(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))}
        className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none]">
        {photos.map((url, i) => (
          <img key={url} src={url} alt={`${listingTitle(listing)} ${brandModel(listing)} — تصويرة ${i + 1}`} width={1024} height={768}
            {...(i === 0 ? { fetchPriority: "high" as const } : { loading: "lazy" as const })} decoding="async"
            className={`aspect-[4/3] w-full shrink-0 snap-center object-cover ${listing.status === "sold" ? "opacity-40" : ""}`} />
        ))}
      </div>
      {listing.status === "sold" && <span className="absolute inset-x-0 top-1/2 -translate-y-1/2 bg-accent py-2 text-center text-2xl font-black text-accent-foreground">تباعت</span>}
      <Link to="/souk" aria-label="رجوع للسوق" className="absolute end-3 top-3 grid size-10 place-items-center rounded-full bg-card shadow"><ChevronRight aria-hidden="true" /></Link>
      <span className="absolute bottom-3 start-3 rounded-md bg-foreground/75 px-2 py-0.5 text-sm font-bold text-background" dir="ltr">{Math.min(index + 1, photos.length)}/{photos.length}</span>
    </div>
  );
}

function ListingPage() {
  const listing = Route.useLoaderData();
  const sold = listing.status === "sold";
  const specs: [string, string][] = [
    ["النوع", kindLabels[listing.kind]], ["الماركة", listing.brand],
    ...(listing.model ? [["الموديل", listing.model] as [string, string]] : []),
    ...(listing.groups ? [["عدد الرؤوس", String(listing.groups)] as [string, string]] : []),
    ["الحالة", conditionLabels[listing.condition]],
    ...(listing.warranty_months ? [["الضمانة", warrantyLabels[listing.warranty_months]] as [string, string]] : []),
    ["المدينة", listing.city],
  ];
  const box = "rounded-2xl border bg-card p-4";
  return (
    <div className="min-h-screen bg-muted pb-28">
      <div className="mx-auto max-w-3xl">
        <Gallery listing={listing} />
        <main className="space-y-4 px-4 py-5">
          <div>
            <h1 className="text-2xl font-black">{listingTitle(listing)}</h1>
            <p dir="ltr" className="text-end text-lg text-muted-foreground">{brandModel(listing)}</p>
            <div className="mt-2"><ListingBadges condition={listing.condition} warranty={listing.warranty_months} long /></div>
            {listing.warranty_months && <p className="mt-1 text-xs text-muted-foreground">{WARRANTY_NOTE}</p>}
            <p className="mt-3 text-3xl font-black text-primary"><bdi dir="ltr" className="whitespace-nowrap">{formatPrice(listing.price_mad)}</bdi> <span className="text-lg">درهم</span></p>
            <p className="mt-1 flex items-center gap-1 text-sm text-muted-foreground"><MapPin aria-hidden="true" className="size-4 shrink-0" />{listing.city} · {relativeDate(listing.created_at)}</p>
          </div>

          <dl className={`${box} divide-y`}>
            {specs.map(([label, value]) => (
              <div key={label} className="grid grid-cols-2 gap-3 py-2.5">
                <dt className="text-muted-foreground">{label}</dt><dd className="font-black">{value}</dd>
              </div>
            ))}
          </dl>

          {listing.description && <section className={box}><h2 className="font-black">الوصف</h2><p className="mt-2 whitespace-pre-line leading-7 text-muted-foreground">{listing.description}</p></section>}

          <section className={`${box} grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3`}>
            <div className="flex min-w-0 items-center gap-3">
              <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-full bg-secondary text-xl font-black text-primary">{listing.seller_name.charAt(0)}</span>
              <div className="min-w-0">
                <p dir="auto" className="break-words text-start font-black">{listing.seller_name}</p>
                <SellerBadge type={listing.seller_type} />
                {listing.seller_profession && <p className="mt-1 break-words text-xs text-muted-foreground">{listing.seller_profession}</p>}
                {listing.seller_city && <p className="mt-1 text-xs text-muted-foreground">مدينة البائع: {listing.seller_city}</p>}
              </div>
            </div>
            <Link to="/souk/seller/$id" params={{ id: listing.owner_id }} className="rounded-full border border-primary px-4 py-2 text-sm font-black text-primary">شوف الحساب</Link>
          </section>

          <section className="rounded-2xl border border-owner-badge/30 bg-owner-badge/5 p-4">
            <h2 className="font-black">علاش تشري من <span translate="no" className="notranslate">قهوتي</span>؟</h2>
            <ul className="mt-2 space-y-1.5 text-sm">
              {["كل بائع مصنف وعندو حساب تقدر تشوفو", "تقدر تطلب فحص من تقني قبل ما تشري", "التواصل مباشر مع البائع فالواتساب، بلا وسيط"].map((line) => (
                <li key={line} className="flex items-center gap-2"><Check aria-hidden="true" className="size-4 shrink-0 text-primary" />{line}</li>
              ))}
            </ul>
            {listing.seller_type !== "technician" && !sold && (
              <Link to="/seekers" search={{ group: "technician", city: listing.city }} className="mt-3 flex items-center justify-center gap-1.5 rounded-full border border-primary/40 bg-card px-3 py-2 text-sm font-bold text-primary">
                <Wrench aria-hidden="true" className="size-4 shrink-0" />طلب فحص من تقني قبل ما تشري
              </Link>
            )}
          </section>

          <ShareButtons url={`${SITE}/souk/${listing.id}`} text={`${listingTitle(listing)} ${brandModel(listing)} — ${formatPrice(listing.price_mad)} درهم`} />
          <AdminListingActions key={listing.id} listingId={listing.id} photos={listing.photos} />
          <ReportListing listingId={listing.id} />
        </main>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t bg-card px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3">
        <div className="mx-auto max-w-3xl">
          {sold ? <p className="rounded-xl bg-muted py-3 text-center font-black text-muted-foreground">هاد الماكينة تباعت</p>
            : listing.seller_has_phone ? <ListingContact listing={listing} label="تواصل مع البائع فالواتساب" className="flex w-full items-center justify-center gap-2 rounded-xl bg-whatsapp py-3.5 text-lg font-black text-whatsapp-foreground" />
            : <p className="rounded-xl bg-muted py-3 text-center font-bold text-muted-foreground">رقم البائع ما متاحش دابا</p>}
        </div>
      </div>
    </div>
  );
}
