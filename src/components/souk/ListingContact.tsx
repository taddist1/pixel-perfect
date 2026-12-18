import { useEffect, useState } from "react";
import { MessageCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { trackSoukWhatsapp } from "@/lib/analytics";
import { listingWhatsappText, type ListingCore } from "@/lib/souk";
import { revealListingPhone, sellerContactMessages } from "@/lib/souk-contact";
import { whatsappUrl } from "@/lib/whatsapp";

type Props = { listing: ListingCore & { id: string }; label: string; className: string };

/** The seller's number is fetched only when a signed-in member presses the button. */
export function ListingContact({ listing, label, className }: Props) {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [url, setUrl] = useState("");

  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(({ data }) => { if (active) setSignedIn(!!data.session); });
    return () => { active = false; };
  }, []);

  if (signedIn === false) {
    const next = typeof window === "undefined" ? "/souk" : window.location.pathname + window.location.search;
    return <a href={`/auth?next=${encodeURIComponent(next)}`} className={className}>🔒 سجّل باش تتواصل</a>;
  }

  async function contact() {
    if (busy) return;
    setBusy(true); setMsg(""); setUrl("");
    const popup = window.open("about:blank", "_blank");
    if (popup) popup.opener = null;
    const result = await revealListingPhone(listing.id);
    setBusy(false);
    if (!result.ok) {
      popup?.close();
      if (result.reason === "sign_in") setSignedIn(false);
      return setMsg(sellerContactMessages[result.reason]);
    }
    trackSoukWhatsapp();
    const link = whatsappUrl(result.phone, listingWhatsappText(listing));
    if (popup) popup.location.replace(link);
    else setUrl(link);
  }

  return (
    <div className="min-w-0">
      <button type="button" onClick={contact} disabled={busy || signedIn === null} className={`${className} disabled:opacity-60`}>
        <MessageCircle aria-hidden="true" className="size-4 shrink-0" />{busy ? "جاري جلب الرقم…" : label}
      </button>
      {url && <a href={url} target="_blank" rel="noopener noreferrer" className="mt-1 block text-center text-sm font-bold text-primary underline">فتح واتساب</a>}
      {msg && <p role="alert" className="mt-1 text-xs">{msg}</p>}
    </div>
  );
}
