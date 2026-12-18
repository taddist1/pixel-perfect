import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

const style = "inline-flex h-12 items-center gap-2 rounded-full bg-accent px-6 text-base font-black text-accent-foreground shadow-xl";

/** Guests are sent to sign in and come back to the listing form. */
export function AddListingButton() {
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(({ data }) => { if (active) setSignedIn(!!data.session); });
    return () => { active = false; };
  }, []);
  return (
    <div className="pointer-events-none fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] left-4 z-40 sm:bottom-6 sm:left-6">
      {signedIn
        ? <Link to="/souk/new" className={`pointer-events-auto ${style}`}><Plus aria-hidden="true" />زيد إعلان</Link>
        : <a href={`/auth?next=${encodeURIComponent("/souk/new")}`} className={`pointer-events-auto ${style}`}><Plus aria-hidden="true" />زيد إعلان</a>}
    </div>
  );
}
