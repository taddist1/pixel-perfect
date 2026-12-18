import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { reportReasons, type ReportReason } from "@/lib/souk";

/** Reports are saved for admins only; each member can report a listing once. */
export function ReportListing({ listingId }: { listingId: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason>("scam");
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function start() {
    const { data } = await supabase.auth.getSession();
    if (!data.session) {
      window.location.assign(`/auth?next=${encodeURIComponent(window.location.pathname)}`);
      return;
    }
    setOpen(true);
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg("");
    const { data } = await supabase.auth.getUser();
    if (!data.user) { setBusy(false); return setMsg("سجّل الدخول باش تبلّغ."); }
    const { error } = await supabase.from("souk_reports").insert({ listing_id: listingId, reporter_id: data.user.id, reason, note: note.trim() });
    setBusy(false);
    if (error && error.code !== "23505") return setMsg("تعذر إرسال التبليغ. عاود المحاولة.");
    setDone(true);
    setMsg(error ? "راه سبق ليك بلّغتي على هاد الإعلان." : "توصلنا بالتبليغ ديالك، شكراً.");
  }

  if (done) return <p role="status" className="text-center text-sm font-bold">{msg}</p>;
  if (!open) return <button type="button" onClick={start} className="mx-auto block text-sm font-bold text-accent underline">بلّغ على هاد الإعلان</button>;

  return (
    <form onSubmit={send} className="rounded-2xl border bg-card p-4">
      <fieldset>
        <legend className="font-black">علاش كتبلّغ على هاد الإعلان؟</legend>
        <div className="mt-3 flex flex-wrap gap-2">
          {reportReasons.map(([value, label]) => (
            <label key={value} className={`cursor-pointer rounded-full border px-4 py-2 text-sm font-bold ${reason === value ? "border-accent bg-accent/10 text-accent" : ""}`}>
              <input type="radio" name="reason" value={value} checked={reason === value} onChange={() => setReason(value)} className="sr-only" />{label}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="mt-3 block text-sm font-bold">ملاحظة (اختياري)
        <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} rows={2} className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm font-normal" />
      </label>
      <div className="mt-3 flex gap-2">
        <button disabled={busy} className="rounded-full bg-accent px-5 py-2 text-sm font-black text-accent-foreground disabled:opacity-60">{busy ? "…" : "صيفط التبليغ"}</button>
        <button type="button" onClick={() => setOpen(false)} className="rounded-full border px-5 py-2 text-sm font-bold">إلغاء</button>
      </div>
      {msg && <p role="alert" className="mt-2 text-sm">{msg}</p>}
    </form>
  );
}
