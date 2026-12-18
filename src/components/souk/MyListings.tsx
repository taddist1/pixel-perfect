import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { brandModel, formatPrice, listingErrorMessage, listingTitle, type SoukKind } from "@/lib/souk";
import { managedPhotoUrls, removeListingPhotos } from "@/lib/souk-photos";
import { flushPush } from "@/lib/push.functions";
import { REVIEW_SENT, REVIEW_WAIT, reviewState } from "@/lib/souk-review";

type Row = { id: string; kind: SoukKind; groups: number | null; brand: string; model: string; price_mad: number; city: string; photos: string[]; status: string; hidden_reason: string | null; created_at: string };

/** The seller's own listings, including sold and hidden ones the public store no longer shows. */
export function MyListings({ userId }: { userId: string }) {
  const queryClient = useQueryClient();
  const [msg, setMsg] = useState("");
  const { data, isPending, isError } = useQuery({
    queryKey: ["souk", "mine", userId],
    queryFn: async () => {
      const { data, error } = await supabase.from("souk_listings")
        .select("id,kind,groups,brand,model,price_mad,city,photos,status,hidden_reason,created_at")
        .eq("owner_id", userId).order("created_at", { ascending: false }).limit(100);
      if (error) throw error;
      const rows = data as Row[];
      const hidden = rows.filter((row) => row.status === "hidden_by_admin").map((row) => row.id);
      const [thumbs, requests] = await Promise.all([
        managedPhotoUrls(rows.flatMap((row) => row.photos.slice(0, 1))),
        hidden.length ? supabase.from("souk_review_requests").select("listing_id,requested_at,pending").in("listing_id", hidden) : null,
      ]);
      const reviews = Object.fromEntries((requests?.data ?? []).map((request) => [request.listing_id, request]));
      return { rows, thumbs, reviews };
    },
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["souk"] });

  async function setStatus(row: Row, status: "active" | "sold") {
    const { error } = await supabase.from("souk_listings").update({ status }).eq("id", row.id).select("id").single();
    setMsg(error ? listingErrorMessage(error.message) : "");
    await refresh();
  }
  const [waiting, setWaiting] = useState<Record<string, boolean>>({});
  /** Asks the admins to look again; the listing stays hidden until an admin shows it. */
  async function requestReview(row: Row) {
    const { data: result, error } = await supabase.rpc("request_listing_review", { _id: row.id });
    if (error || (result !== "sent" && result !== "wait")) { setMsg("تعذّر إرسال طلب المراجعة، عاود المحاولة."); return refresh(); }
    setMsg("");
    if (result === "wait") setWaiting((current) => ({ ...current, [row.id]: true }));
    else flushPush().catch(() => {});
    await refresh();
  }
  async function remove(row: Row) {
    if (!confirm("واش متأكد بغيتي تحذف هاد الإعلان؟")) return;
    const { error } = await supabase.from("souk_listings").delete().eq("id", row.id);
    if (error) return setMsg("تعذّر حذف الإعلان، عاود المحاولة.");
    void removeListingPhotos(row.photos);
    setMsg("");
    await refresh();
  }

  const rows = data?.rows ?? [];
  const button = "rounded-full border px-3 py-1.5 text-sm font-bold";
  return (
    <section id="souk" className="mt-6 scroll-mt-16 rounded-3xl border bg-card p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-black">الإعلانات ديالي ({rows.length})</h2>
        <Link to="/souk/new" className="text-sm font-bold text-primary underline">+ زيد إعلان</Link>
      </div>
      {msg && <p role="alert" className="mt-3 text-sm">{msg}</p>}
      {isPending ? <p className="mt-3">...</p> : isError ? <p role="alert" className="mt-3 text-sm">تعذّر تحميل إعلاناتك، عاود المحاولة بعد قليل.</p>
        : rows.length === 0 ? <p className="mt-3 text-sm text-muted-foreground">مازال ما نشرتي حتى إعلان فالسوق. بيع الماكينات المستعملة ديالك بلاش.</p> : (
          <ul className="mt-3 space-y-3">
            {rows.map((row) => {
              const thumb = row.photos[0] ? data?.thumbs[row.photos[0]] : undefined;
              return (
                <li key={row.id} className="rounded-xl border p-3">
                  <div className="grid grid-cols-[4rem_minmax(0,1fr)] items-center gap-3">
                    <div className="size-16 overflow-hidden rounded-lg bg-muted">{thumb && <img src={thumb} alt="" className="size-full object-cover" />}</div>
                    <div className="min-w-0">
                      <p className="truncate font-bold">{listingTitle(row)} {row.status === "sold" && <span className="rounded-full bg-accent px-2 py-0.5 text-xs text-accent-foreground">تباعت</span>}
                        {row.status === "hidden_by_admin" && <span className="rounded-full bg-muted px-2 py-0.5 text-xs">مخبّي من الإدارة</span>}</p>
                      <p dir="ltr" className="truncate text-end text-sm text-muted-foreground">{brandModel(row)}</p>
                      <p className="text-sm font-bold text-primary"><bdi dir="ltr" className="whitespace-nowrap">{formatPrice(row.price_mad)}</bdi> درهم · <span className="font-normal text-muted-foreground">{row.city}</span></p>
                    </div>
                  </div>
                  {row.status === "hidden_by_admin" && row.hidden_reason && <p className="mt-2 text-sm">السبب: {row.hidden_reason}</p>}
                  {row.status === "hidden_by_admin" && (() => {
                    const state = waiting[row.id] ? "wait" : reviewState(data?.reviews[row.id]);
                    return (
                      <div className="mt-2 rounded-xl border border-primary/30 bg-secondary p-3 text-sm">
                        {state === "sent" ? <p role="status" className="font-bold">{REVIEW_SENT}</p>
                          : state === "wait" ? <p role="status" className="font-bold">{REVIEW_WAIT}</p>
                          : <>
                              <p>عدّل الإعلان على حساب السبب، ومن بعد صيفطو للمراجعة</p>
                              <button onClick={() => requestReview(row)} className="mt-2 rounded-full bg-primary px-4 py-1.5 text-sm font-black text-primary-foreground">صيفط للمراجعة</button>
                            </>}
                      </div>
                    );
                  })()}
                  <div className="mt-3 flex flex-wrap gap-2">
                    {row.status === "active" && <Link to="/souk/$id" params={{ id: row.id }} className={button}>شوف</Link>}
                    <Link to="/souk/new" search={{ edit: row.id }} className={button}>تعديل</Link>
                    {row.status === "active" && <button onClick={() => setStatus(row, "sold")} className={`${button} border-primary text-primary`}>✓ تباعت</button>}
                    {row.status === "sold" && <button onClick={() => setStatus(row, "active")} className={button}>رجّعها متوفرة</button>}
                    <button onClick={() => remove(row)} className={`${button} border-accent text-accent`}>حذف</button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
    </section>
  );
}
