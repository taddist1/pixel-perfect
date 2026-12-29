import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";
import { SoukHeader } from "@/components/souk/SoukHeader";
import { canOpenSoukStore, canSeeSoukStore, soukStoreSearch, soukStores, type SoukStore, type SoukStoreCounts } from "@/config/souk-stores";
import { fetchSoukStoreCounts } from "@/lib/souk-stores-queries";
import { useCoffeeAccess } from "@/lib/souk-coffee-queries";

function StoreCard({ store, counts, isPending, isError }: { store: SoukStore; counts: SoukStoreCounts | undefined; isPending: boolean; isError: boolean }) {
  const count = counts?.[store.key];
  const canOpen = canOpenSoukStore(store, count);
  const soon = store.status === "soon" || count === 0;
  const countLabel = isPending ? "…" : isError ? "—" : `${count ?? 0} إعلان`;
  const Icon = store.icon;
  const className = `group block rounded-2xl border bg-card p-5 shadow-sm transition ${canOpen ? "hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md" : "opacity-70"}`;
  const content = (
    <>
      <div className="flex items-start justify-between gap-3">
        <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-secondary text-primary"><Icon aria-hidden="true" className="size-6" /></span>
        <span className={`rounded-full px-3 py-1 text-xs font-black ${soon ? "bg-muted text-muted-foreground" : "bg-secondary text-primary"}`}>{soon ? "قريبا" : countLabel}</span>
      </div>
      <h2 className="mt-4 text-xl font-black">{store.name}</h2>
      <p className="mt-2 min-h-12 text-sm leading-6 text-muted-foreground">{store.description}</p>
      <div className="mt-5 flex items-center justify-between gap-3 text-sm font-black">
        <span className="text-muted-foreground">{countLabel}</span>
        <span className="inline-flex items-center gap-1 text-primary">{canOpen ? <>دخل للمتجر <ChevronLeft aria-hidden="true" className="size-4 transition group-hover:-translate-x-1" /></> : "قريبا"}</span>
      </div>
    </>
  );
  return canOpen ? (
    <Link to="/souk" search={soukStoreSearch(store)} aria-label={`دخل ل${store.name}`} data-testid={`souk-store-${store.key}`} className={className}>{content}</Link>
  ) : (
    <div aria-disabled="true" data-testid={`souk-store-${store.key}`} className={className}>{content}</div>
  );
}

export function SoukPortal() {
  const coffeeAccess = useCoffeeAccess();
  const countsQuery = useQuery({ queryKey: ["souk", "store-counts"], queryFn: fetchSoukStoreCounts, staleTime: 60_000 });
  const stores = soukStores.filter((store) => canSeeSoukStore(store, coffeeAccess === "allowed"));

  return (
    <div className="min-h-screen bg-muted pb-24">
      <SoukHeader><p className="mt-2 text-sm font-bold text-primary-foreground/85">كل ما يحتاجه مقهاك فبلاصة وحدة</p></SoukHeader>
      <main className="mx-auto max-w-4xl px-4 py-6">
        <h1 className="text-3xl font-black">سوق <span translate="no" className="notranslate">قهوتي</span></h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">آلات ومستلزمات المقهى، وكل متجر بوابتو.</p>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {stores.map((store) => <StoreCard key={store.key} store={store} counts={countsQuery.data} isPending={countsQuery.isPending} isError={countsQuery.isError} />)}
        </div>
      </main>
    </div>
  );
}
