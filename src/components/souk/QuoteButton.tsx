import { useState } from "react";
import { MessageCircle } from "lucide-react";
import { quoteWhatsappText, type NewListing } from "@/lib/souk-new";
import { requestQuotePhone } from "@/lib/souk-new-queries";
import { whatsappUrl } from "@/lib/whatsapp";

type Props = { listing: Pick<NewListing, "id" | "kind" | "groups" | "brand" | "model" | "company_name" | "company_shows_phone">; className: string };

/** Opens the company's WhatsApp with a ready message; the number is fetched only on press. */
export function QuoteButton({ listing, className }: Props) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [url, setUrl] = useState("");

  if (!listing.company_shows_phone) return <p className="rounded-xl bg-muted px-3 py-2 text-center text-sm font-bold text-muted-foreground">رقم الشركة ما متاحش دابا</p>;

  async function ask() {
    if (busy) return;
    setBusy(true); setMsg(""); setUrl("");
    const popup = window.open("about:blank", "_blank");
    if (popup) popup.opener = null;
    try {
      const phone = await requestQuotePhone(listing.id);
      if (!phone) { popup?.close(); return setMsg("هاد الإعلان ما بقاش متاح."); }
      const link = whatsappUrl(phone, quoteWhatsappText(listing));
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
        <MessageCircle aria-hidden="true" className="size-4 shrink-0" />{busy ? "…" : "طلب عرض ثمن"}
      </button>
      {url && <a href={url} target="_blank" rel="noopener noreferrer" className="mt-1 block text-center text-sm font-bold text-primary underline">فتح واتساب</a>}
      {msg && <p role="alert" className="mt-1 text-center text-xs">{msg}</p>}
    </div>
  );
}
