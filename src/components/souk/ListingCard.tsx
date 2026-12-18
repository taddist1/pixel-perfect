import { Link } from "@tanstack/react-router";
import { ChevronLeft, MapPin, Wrench } from "lucide-react";
import { ListingBadges } from "@/components/souk/ListingBadges";
import { ListingContact } from "@/components/souk/ListingContact";
import { SellerBadge } from "@/components/souk/SellerBadge";
import { brandModel, formatPrice, listingPhotoUrl, listingTitle, type PublicListing } from "@/lib/souk";

const whatsappButton = "inline-flex items-center justify-center gap-1.5 rounded-full bg-whatsapp px-4 py-2 text-sm font-black text-whatsapp-foreground";

export function ListingCard({ listing, showSeller = true }: { listing: PublicListing; showSeller?: boolean }) {
  const sold = listing.status === "sold";
  const photo = listingPhotoUrl(listing, listing.photos[0]);
  return (
    <article className="overflow-hidden rounded-2xl border bg-card">
      <div className="grid grid-cols-[8.5rem_minmax(0,1fr)] sm:grid-cols-[11rem_minmax(0,1fr)]">
        <Link to="/souk/$id" params={{ id: listing.id }} className="relative block bg-muted" aria-label={`${listingTitle(listing)} ${brandModel(listing)}`}>
          {photo && <img src={photo} alt="" loading="lazy" decoding="async" width={320} height={320} className={`h-full min-h-36 w-full object-cover ${sold ? "opacity-40" : ""}`} />}
          {sold && <span className="absolute inset-x-0 top-1/2 -translate-y-1/2 bg-accent py-1.5 text-center text-lg font-black text-accent-foreground">تباعت</span>}
          <span className="absolute bottom-2 start-2 rounded-md bg-foreground/75 px-2 py-0.5 text-xs font-bold text-background">{listing.photos.length} تصاور</span>
        </Link>
        <div className="min-w-0 p-3 sm:p-4">
          <Link to="/souk/$id" params={{ id: listing.id }} className="block">
            <h3 className={`truncate text-base font-black sm:text-lg ${sold ? "text-muted-foreground" : ""}`}>{listingTitle(listing)}</h3>
            <p dir="ltr" className="truncate text-end text-sm text-muted-foreground">{brandModel(listing)}</p>
          </Link>
          <div className="mt-2"><ListingBadges condition={listing.condition} warranty={listing.warranty_months} /></div>
          <p className={`mt-2 text-xl font-black ${sold ? "text-muted-foreground" : "text-primary"}`}><bdi dir="ltr" className="whitespace-nowrap">{formatPrice(listing.price_mad)}</bdi> <span className="text-sm">درهم</span></p>
          <p className="mt-1 flex items-center gap-1 truncate text-xs text-muted-foreground"><MapPin aria-hidden="true" className="size-3.5 shrink-0" />{listing.city}</p>
        </div>
      </div>
      <div className="border-t border-dashed px-3 py-3 sm:px-4">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
          {showSeller ? (
            <div className="min-w-0">
              <p dir="auto" className="break-words text-start font-black">{listing.seller_name}</p>
              <SellerBadge type={listing.seller_type} />
              {listing.seller_profession && <p className="mt-1 break-words text-xs text-muted-foreground">{listing.seller_profession}</p>}
              {listing.seller_city && <p className="mt-1 text-xs text-muted-foreground">مدينة البائع: {listing.seller_city}</p>}
              <Link to="/souk/seller/$id" params={{ id: listing.owner_id }} className="mt-0.5 flex items-center gap-0.5 text-sm font-bold text-primary underline">شوف الحساب <ChevronLeft aria-hidden="true" className="size-4" /></Link>
            </div>
          ) : <SellerBadge type={listing.seller_type} />}
          {sold ? <span className="rounded-full bg-muted px-4 py-2 text-sm font-black text-muted-foreground">تباعت</span>
            : listing.seller_has_phone ? <ListingContact listing={listing} label="واتساب" className={whatsappButton} /> : null}
        </div>
        {!sold && listing.seller_type !== "technician" && (
          <Link to="/seekers" search={{ group: "technician", city: listing.city }} className="mt-3 flex items-center justify-center gap-1.5 rounded-full border border-primary/40 bg-secondary px-3 py-2 text-sm font-bold text-primary">
            <Wrench aria-hidden="true" className="size-4 shrink-0" />طلب فحص من تقني قبل ما تشري
          </Link>
        )}
      </div>
    </article>
  );
}
