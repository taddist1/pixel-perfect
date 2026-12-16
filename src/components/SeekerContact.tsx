import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { contactMessages, revealSeekerPhone } from "@/lib/seeker-contact";
import { whatsappUrl } from "@/lib/whatsapp";

type Props = {
  seeker: { id: string | null; full_name: string | null; phone?: string | null; can_contact?: boolean | null };
  className: string;
};

/** Distributor numbers are public; other talent numbers are fetched one at a time for signed-in members. */
export function SeekerContact({ seeker, className }: Props) {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [url, setUrl] = useState("");

  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(({ data }) => { if (active) setSignedIn(!!data.session); });
    return () => { active = false; };
  }, []);

  const text = `سلام ${seeker.full_name ?? ""}، شفت ملفك في منصة قهوتي وعندي فرصة عمل ليك.`;
  if (seeker.phone) {
    return <a href={whatsappUrl(seeker.phone, text)} target="_blank" rel="noopener noreferrer" className={className}>تواصل عبر واتساب</a>;
  }
  if (!seeker.can_contact || !seeker.id) return null;
  const id = seeker.id;

  if (signedIn === false) {
    const next = typeof window === "undefined" ? "/seekers" : window.location.pathname + window.location.search;
    return <a href={`/auth?next=${encodeURIComponent(next)}`} className={className}>🔒 سجّل باش تتواصل</a>;
  }

  async function contact() {
    if (busy) return;
    setBusy(true); setMsg(""); setUrl("");
    const popup = window.open("about:blank", "_blank");
    if (popup) popup.opener = null;
    const result = await revealSeekerPhone(id);
    setBusy(false);
    if (!result.ok) {
      popup?.close();
      if (result.reason === "sign_in") setSignedIn(false);
      return setMsg(contactMessages[result.reason]);
    }
    const link = whatsappUrl(result.phone, text);
    if (popup) popup.location.replace(link);
    else setUrl(link);
  }

  return (
    <>
      <button type="button" onClick={contact} disabled={busy || signedIn === null} className={`${className} w-full disabled:opacity-60`}>
        {busy ? "جاري جلب الرقم…" : "تواصل عبر واتساب"}
      </button>
      {url && <a href={url} target="_blank" rel="noopener noreferrer" className="mt-2 block text-center text-sm font-bold text-primary underline">فتح واتساب</a>}
      {msg && <p role="alert" className="mt-2 text-xs">{msg}</p>}
    </>
  );
}
