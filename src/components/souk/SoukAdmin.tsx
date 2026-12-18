import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { brandModel, formatPrice, listingTitle, reportReasons, sellerLabels, sellerType, type SoukKind } from "@/lib/souk";
import { managedPhotoUrls, removeListingPhotos } from "@/lib/souk-photos";

type Listing = { id: string; owner_id: string; kind: SoukKind; groups: number | null; brand: string; model: string; price_mad: number; city: string; photos: string[]; status: string; hidden_reason: string | null; created_at: string };
type Owner = { id: string; full_name: string | null; account_type: string | null; profession: string | null };
type Report = { id: string; listing_id: string; reason: string; note: string; created_at: string };

const reasons = ["إعلان ما محتارمش القواعد", "معلومات غالطة", "شبهة نصب", "إعلان مكرر", "ماشي ماكينة ولا طحانة"];
const statusLabels: Record<string, string> = { active: "نشط", sold: "تباعت", hidden_by_admin: "مخبّي" };

/** Admin view of every listing and report; hiding or deleting tells the seller why. */
export function SoukAdmin({ onCount }: { onCount: (count: number) => void }) {
  const [listings, setListings] = useState<Listing[]>([]);
  const [owners, setOwners] = useState<Record<string, Owner>>({});
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const [reports, setReports] = useState<Report[]>([]);
  const [failed, setFailed] = useState(false);
  const [reviews, setReviews] = useState<Set<string>>(new Set());

  async function load() {
    const [l, r, q] = await Promise.all([
      supabase.from("souk_listings").select("id,owner_id,kind,groups,brand,model,price_mad,city,photos,status,hidden_reason,created_at").order("created_at", { ascending: false }).limit(300),
      supabase.from("souk_reports").select("id,listing_id,reason,note,created_at").order("created_at", { ascending: false }).limit(300),
      supabase.from("souk_review_requests").select("listing_id").eq("pending", true).limit(300),
    ]);
    setReviews(new Set((q.data ?? []).map((request) => request.listing_id)));
    setFailed(!!l.error || !!r.error);
    const rows = (l.data ?? []) as Listing[];
    setListings(rows); setReports((r.data ?? []) as Report[]); onCount(rows.length);
    const ids = [...new Set(rows.map((row) => row.owner_id))];
    if (ids.length) {
      const { data } = await supabase.from("profiles").select("id,full_name,account_type,profession").in("id", ids);
      setOwners(Object.fromEntries((data ?? []).map((owner) => [owner.id, owner])));
    }
    setThumbs(await managedPhotoUrls(rows.flatMap((row) => row.photos.slice(0, 1))));
  }
  useEffect(() => { void load(); }, []);

  const reportsFor = (id: string) => reports.filter((report) => report.listing_id === id);
  return (
    <div className="mt-6 space-y-4">
      {failed && <p role="alert" className="rounded-2xl border p-4 text-center">تعذر تحميل إعلانات السوق. عاود المحاولة.</p>}
      {reports.length > 0 && <p className="rounded-2xl border border-accent/40 bg-accent/5 p-4 font-bold">كاين {reports.length} تبليغ. الإعلانات المبلّغ عليها معلّمة لتحت.</p>}
      {!failed && listings.length === 0 && <p className="rounded-2xl border p-10 text-center text-muted-foreground">ما كاين حتى إعلان فالسوق دابا.</p>}
      {listings.map((listing) => (
        <ListingRow key={listing.id} listing={listing} owner={owners[listing.owner_id]} thumb={listing.photos[0] ? thumbs[listing.photos[0]] : undefined} reports={reportsFor(listing.id)} reviewRequested={reviews.has(listing.id) && listing.status === "hidden_by_admin"} onChanged={load} />
      ))}
    </div>
  );
}

function ListingRow({ listing, owner, thumb, reports, reviewRequested, onChanged }: { listing: Listing; owner: Owner | undefined; thumb: string | undefined; reports: Report[]; reviewRequested: boolean; onChanged: () => void }) {
  const [action, setAction] = useState<"hide" | "delete" | null>(null);
  const [preset, setPreset] = useState(reasons[0] ?? "");
  const [custom, setCustom] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  async function moderate(kind: "hide" | "unhide" | "delete") {
    const reason = custom.trim() || preset;
    setBusy(true); setMsg("");
    const { error } = await supabase.rpc("admin_moderate_listing", { _id: listing.id, _action: kind, _reason: kind === "unhide" ? "" : reason });
    setBusy(false);
    if (error) return setMsg("وقع خطأ، عاود المحاولة.");
    if (kind === "delete") void removeListingPhotos(listing.photos);
    setAction(null);
    onChanged();
  }
  async function clearReport(id: string) {
    await supabase.from("souk_reports").delete().eq("id", id);
    onChanged();
  }

  const button = "rounded-full border px-4 py-1.5 text-sm font-bold";
  return (
    <div className={`rounded-2xl border bg-card p-4 ${listing.status === "hidden_by_admin" ? "opacity-70" : ""}`}>
      <div className="grid grid-cols-[4rem_minmax(0,1fr)] items-center gap-3">
        <div className="size-16 overflow-hidden rounded-lg bg-muted">{thumb && <img src={thumb} alt="" className="size-full object-cover" />}</div>
        <div className="min-w-0">
          <p className="truncate font-black">{listingTitle(listing)} · <span dir="ltr">{brandModel(listing)}</span></p>
          <p className="text-sm"><bdi dir="ltr" className="whitespace-nowrap">{formatPrice(listing.price_mad)}</bdi> درهم · {listing.city} · <span className="font-bold">{statusLabels[listing.status] ?? listing.status}</span>
            {reviewRequested && <span className="ms-2 rounded-full bg-accent px-2 py-0.5 text-xs font-bold text-accent-foreground">طلب المراجعة</span>}</p>
          <p className="truncate text-xs text-muted-foreground">{owner?.full_name ?? "بدون اسم"} · {sellerLabels[sellerType(owner)]} · {new Date(listing.created_at).toLocaleDateString("ar-MA")}</p>
        </div>
      </div>
      {listing.status === "hidden_by_admin" && listing.hidden_reason && <p className="mt-2 text-sm">سبب الإخفاء: {listing.hidden_reason}</p>}
      {reports.length > 0 && (
        <ul className="mt-3 space-y-2 rounded-xl border border-accent/40 bg-accent/5 p-3 text-sm">
          {reports.map((report) => (
            <li key={report.id} className="flex flex-wrap items-center justify-between gap-2">
              <span><b>تبليغ: {reportReasons.find(([value]) => value === report.reason)?.[1] ?? report.reason}</b>{report.note && ` — ${report.note}`} <span className="text-xs text-muted-foreground">({new Date(report.created_at).toLocaleDateString("ar-MA")})</span></span>
              <button onClick={() => clearReport(report.id)} className="text-xs font-bold underline">تعالج</button>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {listing.status === "active" && <Link to="/souk/$id" params={{ id: listing.id }} className={button}>شوف</Link>}
        <Link to="/souk/new" search={{ edit: listing.id }} className={button}>تعديل</Link>
        {listing.status === "hidden_by_admin"
          ? <button disabled={busy} onClick={() => moderate("unhide")} className={button}>رجّعو ظاهر</button>
          : <button onClick={() => setAction(action === "hide" ? null : "hide")} className={button}>خبّيه</button>}
        <button onClick={() => setAction(action === "delete" ? null : "delete")} className={`${button} border-accent text-accent`}>🗑 حذف</button>
        {msg && <span role="alert" className="text-sm">{msg}</span>}
      </div>
      {action && (
        <div className="mt-3 rounded-xl border p-3">
          <p className="text-sm font-black">السبب اللي غادي يوصل للبائع:</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <select aria-label="السبب" value={preset} onChange={(e) => setPreset(e.target.value)} className="h-10 rounded-lg border bg-background px-2 text-sm">
              {reasons.map((reason) => <option key={reason}>{reason}</option>)}
            </select>
            <input aria-label="سبب آخر" value={custom} onChange={(e) => setCustom(e.target.value)} maxLength={300} placeholder="ولا كتب سبب آخر" className="h-10 rounded-lg border bg-background px-3 text-sm" />
          </div>
          <div className="mt-3 flex gap-2">
            <button disabled={busy} onClick={() => moderate(action)} className="rounded-full bg-accent px-4 py-1.5 text-sm font-black text-accent-foreground disabled:opacity-50">{busy ? "…" : action === "hide" ? "خبّي وعلم البائع" : "حذف نهائي وعلم البائع"}</button>
            <button onClick={() => setAction(null)} className={button}>إلغاء</button>
          </div>
        </div>
      )}
    </div>
  );
}
