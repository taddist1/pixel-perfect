import { Link } from "@tanstack/react-router";
import { Building2, MapPin } from "lucide-react";
import { QuoteButton } from "@/components/souk/QuoteButton";
import { brandModel, listingTitle } from "@/lib/souk";
import { newListingLabel, newListingPhotoUrl, type NewListing } from "@/lib/souk-new";

export const newBadge = "rounded-full bg-accent px-2.5 py-1 text-xs font-black text-accent-foreground";

/** A brand-new machine from a subscribed company: no price and no condition, only a quote request. */
export function NewListingCard({ listing }: { listing: NewListing }) {
  const photo = newListingPhotoUrl(listing.id, listing.photos[0]);
  return (
    <article className="overflow-hidden rounded-2xl border bg-card">
      <div className="grid grid-cols-[8.5rem_minmax(0,1fr)] sm:grid-cols-[11rem_minmax(0,1fr)]">
        <Link to="/souk/brand-new/$id" params={{ id: listing.id }} className="relative block bg-muted" aria-label={newListingLabel(listing)}>
          {photo && <img src={photo} alt="" loading="lazy" decoding="async" width={320} height={320} className="h-full min-h-36 w-full object-cover" />}
          <span className="absolute bottom-2 start-2 rounded-md bg-foreground/75 px-2 py-0.5 text-xs font-bold text-background">{listing.photos.length} تصاور</span>
        </Link>
        <div className="min-w-0 p-3 sm:p-4">
          <Link to="/souk/brand-new/$id" params={{ id: listing.id }} className="block">
            <h3 className="truncate text-base font-black sm:text-lg">{listingTitle(listing)}</h3>
            <p dir="ltr" className="truncate text-end text-sm text-muted-foreground">{brandModel(listing)}</p>
          </Link>
          <p className="mt-2"><span className={newBadge}>جديد</span></p>
          <p className="mt-2 flex items-center gap-1 text-sm font-black"><Building2 aria-hidden="true" className="size-4 shrink-0 text-primary" /><span dir="auto" className="min-w-0 truncate">{listing.company_name}</span></p>
          <p className="mt-1 flex items-center gap-1 truncate text-xs text-muted-foreground"><MapPin aria-hidden="true" className="size-3.5 shrink-0" />{listing.company_city}</p>
        </div>
      </div>
      <div className="border-t border-dashed px-3 py-3 sm:px-4">
        <QuoteButton listing={listing} className="flex w-full items-center justify-center gap-1.5 rounded-full bg-whatsapp px-4 py-2.5 text-sm font-black text-whatsapp-foreground" />
      </div>
    </article>
  );
}
