import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Building2, MapPin, MessageCircle } from "lucide-react";
import { COFFEE_RESTRICTED, coffeeKindLabels, coffeeWhatsappText, type CoffeeProduct } from "@/lib/souk-coffee";
import { requestCoffeeQuotePhone, type CoffeeAccess } from "@/lib/souk-coffee-queries";
import { whatsappUrl } from "@/lib/whatsapp";

/** Shown instead of the products to guests and to accounts that are neither distributors nor technicians. */
export function CoffeeRestricted({ access }: { access: CoffeeAccess }) {
  return (
    <div className="mt-6 rounded-2xl border bg-card p-8 text-center">
      <p className="text-lg font-black">{COFFEE_RESTRICTED}</p>
      {access !== "guest" && <p className="mt-2 text-sm text-muted-foreground">إلا كنتي موزع ولا تقني، تسنى حتى تعتمد إدارة قهوتي الحساب ديالك.</p>}
      {access === "guest"
        ? <a href={`/auth?next=${encodeURIComponent("/souk?sec=coffee")}`} className="mt-4 inline-block rounded-full bg-primary px-5 py-2 text-sm font-bold text-primary-foreground">دخل لحسابك</a>
        : <Link to="/souk" className="mt-4 inline-block rounded-full bg-primary px-5 py-2 text-sm font-bold text-primary-foreground">رجع للمتجر</Link>}
    </div>
  );
}

type QuoteProps = { product: Pick<CoffeeProduct, "id" | "name" | "quantity" | "company_name" | "company_shows_phone">; className: string };

/** Opens the company's WhatsApp with the product's name; the number is fetched only on press. */
export function CoffeeQuoteButton({ product, className }: QuoteProps) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [url, setUrl] = useState("");

  if (!product.company_shows_phone) return <p className="rounded-xl bg-muted px-3 py-2 text-center text-sm font-bold text-muted-foreground">رقم الشركة ما متاحش دابا</p>;

  async function ask() {
    if (busy) return;
    setBusy(true); setMsg(""); setUrl("");
    const popup = window.open("about:blank", "_blank");
    if (popup) popup.opener = null;
    try {
      const phone = await requestCoffeeQuotePhone(product.id);
      if (!phone) { popup?.close(); return setMsg("هاد المنتوج ما بقاش متاح."); }
      const link = whatsappUrl(phone, coffeeWhatsappText(product));
      if (popup) popup.location.replace(link);
      else setUrl(link);
    } catch {
      popup?.close();
      setMsg("تعذر فتح واتساب. عاود المحاولة.");
    } finally { setBusy(false); }
  }

  return (
    <div className="min-w-0">
      <button type="button" onClick={ask} disabled={busy} className={`${className} disabled:opacity-60`}>
        <MessageCircle aria-hidden="true" className="size-4 shrink-0" />{busy ? "…" : "طلب الثمن فالواتساب"}
      </button>
      {url && <a href={url} target="_blank" rel="noopener noreferrer" className="mt-1 block text-center text-sm font-bold text-primary underline">فتح واتساب</a>}
      {msg && <p role="alert" className="mt-1 text-center text-xs">{msg}</p>}
    </div>
  );
}

/** A coffee product from a subscribed company: no price, only a WhatsApp request. */
export function CoffeeProductCard({ product, photo }: { product: CoffeeProduct; photo: string | undefined }) {
  return (
    <article className="overflow-hidden rounded-2xl border bg-card">
      <div className="grid grid-cols-[8.5rem_minmax(0,1fr)] sm:grid-cols-[11rem_minmax(0,1fr)]">
        <Link to="/souk/coffee/$id" params={{ id: product.id }} className="relative block bg-muted" aria-label={product.name}>
          {photo && <img src={photo} alt="" loading="lazy" decoding="async" width={320} height={320} className="h-full min-h-36 w-full object-cover" />}
          <span className="absolute bottom-2 start-2 rounded-md bg-foreground/75 px-2 py-0.5 text-xs font-bold text-background">{coffeeKindLabels[product.kind]}</span>
        </Link>
        <div className="min-w-0 p-3 sm:p-4">
          <Link to="/souk/coffee/$id" params={{ id: product.id }} className="block">
            <h3 dir="auto" className="line-clamp-2 break-words text-start text-base font-black sm:text-lg">{product.name}</h3>
          </Link>
          <p className="mt-2 flex items-center gap-1 text-sm font-black"><Building2 aria-hidden="true" className="size-4 shrink-0 text-primary" /><span dir="auto" className="min-w-0 truncate">{product.company_name}</span></p>
          <p className="mt-1 flex items-center gap-1 truncate text-xs text-muted-foreground"><MapPin aria-hidden="true" className="size-3.5 shrink-0" />{product.company_city}</p>
          <p className="mt-2 break-words text-sm">الكمية: <b dir="auto">{product.quantity}</b></p>
          <p className="break-words text-sm">أقل كمية للطلب: <b dir="auto">{product.min_order}</b></p>
        </div>
      </div>
      <div className="border-t border-dashed px-3 py-3 sm:px-4">
        <CoffeeQuoteButton product={product} className="flex w-full items-center justify-center gap-1.5 rounded-full bg-whatsapp px-4 py-2.5 text-sm font-black text-whatsapp-foreground" />
        <p className="mt-1.5 text-center text-xs text-muted-foreground">الثمن بالتراضي فالواتساب</p>
      </div>
    </article>
  );
}
