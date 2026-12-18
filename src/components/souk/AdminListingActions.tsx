import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { removeListingPhotos } from "@/lib/souk-photos";

/** The database rechecks the admin role before deleting and notifying the seller. */
export function AdminListingActions({ listingId, photos }: { listingId: string; photos: string[] }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [isAdmin, setIsAdmin] = useState(false);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    let active = true;
    const check = async () => {
      setIsAdmin(false);
      try {
        const { data, error } = await supabase.auth.getUser();
        if (error || !data.user) return;
        const role = await supabase.rpc("has_role", { _user_id: data.user.id, _role: "admin" });
        if (active) setIsAdmin(!role.error && role.data === true);
      } catch { /* Fail closed: no management controls without a verified role. */ }
    };
    void check();
    const { data: listener } = supabase.auth.onAuthStateChange(() => { if (active) void check(); });
    return () => { active = false; listener.subscription.unsubscribe(); };
  }, []);

  async function remove(e: React.FormEvent) {
    e.preventDefault();
    if (busy || !reason.trim()) return;
    setBusy(true); setMsg("");
    try {
      const { data, error } = await supabase.rpc("admin_moderate_listing", {
        _id: listingId, _action: "delete", _reason: reason.trim(),
      });
      if (error || data !== true) {
        setMsg("تعذر مسح الإعلان. عاود المحاولة.");
        return;
      }
      void removeListingPhotos(photos).catch(() => {});
      await queryClient.invalidateQueries({ queryKey: ["souk"] });
      await navigate({ to: "/souk" });
    } catch {
      setMsg("تعذر مسح الإعلان. عاود المحاولة.");
    } finally { setBusy(false); }
  }

  if (!isAdmin) return null;
  return (
    <section className="rounded-2xl border border-accent/40 bg-card p-4">
      <h2 className="font-black">إدارة الإعلان</h2>
      {!open ? (
        <button type="button" onClick={() => setOpen(true)} className="mt-3 rounded-full bg-accent px-5 py-2 font-bold text-accent-foreground">مسح الإعلان</button>
      ) : (
        <form onSubmit={remove} className="mt-3 space-y-3">
          <p className="text-sm font-bold">واش متأكد؟ الإعلان غادي يتمسح نهائياً، والبائع غادي يتوصل بالسبب.</p>
          <label className="block text-sm font-bold">سبب المسح
            <input required value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} placeholder="مثلاً: إعلان ديال التجربة" className="mt-1 h-12 w-full rounded-xl border bg-background px-3 font-normal" />
          </label>
          <div className="flex flex-wrap gap-2">
            <button disabled={busy || !reason.trim()} className="rounded-full bg-accent px-5 py-2 font-bold text-accent-foreground disabled:opacity-50">{busy ? "جاري المسح…" : "تأكيد المسح النهائي"}</button>
            <button type="button" disabled={busy} onClick={() => { setOpen(false); setMsg(""); }} className="rounded-full border px-5 py-2 font-bold">إلغاء</button>
          </div>
          {msg && <p role="alert" className="text-sm font-bold">{msg}</p>}
        </form>
      )}
    </section>
  );
}