import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { MapPin } from "lucide-react";
import { ListingCard } from "@/components/souk/ListingCard";
import { SellerBadge } from "@/components/souk/SellerBadge";
import { SoukHeader } from "@/components/souk/SoukHeader";
import { supabase } from "@/integrations/supabase/client";
import { fetchSellerListings } from "@/lib/souk-queries";
import { publicTrustScore, reviewAverage } from "@/lib/trust";

const T = "حساب البائع فالسوق — قهوتي";
const D = "شوف نوع البائع والمدينة ديالو والإعلانات النشطة ديالو فسوق الماكينات المستعملة.";

export const Route = createFileRoute("/souk/seller/$id")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: T }, { name: "description", content: D }, { name: "robots", content: "noindex" },
      { property: "og:title", content: T }, { property: "og:description", content: D },
      { property: "og:type", content: "profile" }, { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SellerPage,
});

/** Professionals show the same trust badge as on the talents list. */
async function fetchSellerTrust(sellerId: string) {
  const [profile, reviews, adjustment] = await Promise.all([
    supabase.from("public_seekers").select("full_name,city,has_phone,avatar_url,profession,experience_years,skills").eq("id", sellerId).maybeSingle(),
    supabase.from("reviews").select("rating,is_hidden").eq("seeker_id", sellerId),
    supabase.from("public_trust_adjustments" as never).select("adjustment").eq("seeker_id", sellerId).maybeSingle(),
  ]);
  if (profile.error || !profile.data) return null;
  return publicTrustScore({
    profile: profile.data,
    ratingAvg: reviewAverage(reviews.data ?? []),
    adjustment: (adjustment.data as { adjustment: number } | null)?.adjustment,
  });
}

function SellerPage() {
  const { id } = Route.useParams();
  const listings = useQuery({ queryKey: ["souk", "seller", id], queryFn: () => fetchSellerListings(id) });
  const seller = listings.data?.[0];
  const trust = useQuery({ queryKey: ["souk", "seller-trust", id], queryFn: () => fetchSellerTrust(id), enabled: !!seller?.seller_is_professional });
  const active = (listings.data ?? []).filter((listing) => listing.status === "active");

  return (
    <div className="min-h-screen bg-muted pb-24">
      <SoukHeader back="/souk" title="حساب البائع" />
      <main className="mx-auto max-w-3xl px-4 py-5">
        {listings.isError ? <p role="alert" className="rounded-2xl border bg-card p-8 text-center">تعذر تحميل الحساب. عاود المحاولة بعد قليل.</p>
          : listings.isPending ? <p className="p-8 text-center text-muted-foreground">جاري التحميل…</p>
          : !seller ? (
            <div className="rounded-2xl border bg-card p-8 text-center">
              <p className="font-bold">هاد البائع ما عندو حتى إعلان فالسوق دابا.</p>
              <Link to="/souk" className="mt-4 inline-block rounded-full bg-primary px-5 py-2 font-bold text-primary-foreground">شوف السوق كامل</Link>
            </div>
          ) : (
            <>
              <section className="flex items-center gap-4 rounded-2xl border bg-card p-5">
                <span aria-hidden="true" className="grid size-16 shrink-0 place-items-center rounded-full bg-secondary text-2xl font-black text-primary">{seller.seller_name.charAt(0)}</span>
                <div className="min-w-0">
                  <h2 dir="auto" className="break-words text-start text-xl font-black">{seller.seller_name}</h2>
                  <SellerBadge type={seller.seller_type} />
                  {seller.seller_profession && <p className="mt-1 break-words text-sm text-muted-foreground">{seller.seller_profession}</p>}
                  {seller.seller_city && <p className="mt-1 flex items-center gap-1 text-sm text-muted-foreground"><MapPin aria-hidden="true" className="size-4 shrink-0" />{seller.seller_city}</p>}
                  {trust.data && <span className="mt-2 inline-block rounded-full border border-primary/40 px-3 py-1 text-xs font-bold text-primary" title="مؤشر الثقة">{trust.data.icon} {trust.data.label} · {trust.data.score}</span>}
                </div>
              </section>
              <h2 className="mt-6 text-lg font-black">الإعلانات النشطة ({active.length})</h2>
              {active.length === 0 ? <p className="mt-3 rounded-2xl border bg-card p-6 text-center text-muted-foreground">ما عندو حتى إعلان نشط دابا.</p>
                : <div className="mt-3 grid gap-4">{active.map((listing) => <ListingCard key={listing.id} listing={listing} showSeller={false} />)}</div>}
            </>
          )}
      </main>
    </div>
  );
}
