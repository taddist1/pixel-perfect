import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Camera, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { DESCRIPTION_MAX, MAX_LISTING_PHOTOS, OTHER_BRAND, brandModel, brandsFor, kindLabels, kinds, listingTitle, type SoukKind } from "@/lib/souk";
import {
  MAX_COMPANY_ACTIVE, NEW_PHOTO_OWNER, newListingErrorMessage, normalizeCompanyWhatsapp, moroccoToday, subscriptionLabels, subscriptionState, type Company,
} from "@/lib/souk-new";
import { managedPhotoUrls, removeListingPhotos, uploadListingPhoto } from "@/lib/souk-photos";
import { useCities } from "@/lib/use-cities";

type Row = { id: string; company_id: string; kind: SoukKind; brand: string; model: string; groups: number | null; description: string; photos: string[]; is_active: boolean; view_count: number; quote_click_count: number; created_at: string };

const field = "mt-1 h-11 w-full rounded-xl border bg-background px-3 font-normal";
const button = "rounded-full border px-4 py-1.5 text-sm font-bold";
const primary = "rounded-full bg-primary px-5 py-2 text-sm font-black text-primary-foreground disabled:opacity-60";
const choice = (on: boolean) => `rounded-xl border px-3 py-2.5 font-black ${on ? "border-primary bg-secondary text-primary ring-1 ring-primary" : "bg-background"}`;

/** Admin-only: subscribed companies and their brand-new machines, with private counters. */
export function NewMachinesAdmin() {
  const queryClient = useQueryClient();
  const [companies, setCompanies] = useState<Company[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const [failed, setFailed] = useState(false);
  const [companyForm, setCompanyForm] = useState<Company | "new" | null>(null);
  const [listingForm, setListingForm] = useState<Row | "new" | null>(null);

  async function load() {
    const [c, l] = await Promise.all([
      supabase.from("souk_companies").select("id,name,city,whatsapp,show_phone,sub_start,sub_end").order("name").limit(500),
      supabase.from("souk_new_listings").select("id,company_id,kind,brand,model,groups,description,photos,is_active,view_count,quote_click_count,created_at").order("created_at", { ascending: false }).limit(500),
    ]);
    setFailed(!!c.error || !!l.error);
    const list = (l.data ?? []) as Row[];
    setCompanies(c.data ?? []); setRows(list);
    setThumbs(await managedPhotoUrls(list.flatMap((row) => row.photos.slice(0, 1))));
    void queryClient.invalidateQueries({ queryKey: ["souk", "new"] });
  }
  useEffect(() => { void load(); }, []);

  const companyOf = (id: string) => companies.find((company) => company.id === id);
  const activeOf = (id: string) => rows.filter((row) => row.company_id === id && row.is_active).length;

  return (
    <div className="mt-6 space-y-8">
      {failed && <p role="alert" className="rounded-2xl border p-4 text-center">تعذر تحميل الآلات الجديدة. عاود المحاولة.</p>}

      <section>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-black">الشركات ({companies.length})</h2>
          <button onClick={() => setCompanyForm("new")} className={primary}>+ زيد شركة</button>
        </div>
        {companyForm === "new" && <CompanyForm company={null} onClose={() => setCompanyForm(null)} onSaved={() => { setCompanyForm(null); void load(); }} />}
        <div className="mt-3 space-y-3">
          {companies.length === 0 && !failed && <p className="rounded-2xl border p-6 text-center text-muted-foreground">ما كاين حتى شركة. زيد الشركة قبل ما تزيد الإعلانات ديالها.</p>}
          {companies.map((company) => {
            const state = subscriptionState(company);
            return companyForm !== "new" && companyForm?.id === company.id
              ? <CompanyForm key={company.id} company={company} onClose={() => setCompanyForm(null)} onSaved={() => { setCompanyForm(null); void load(); }} />
              : (
                <div key={company.id} className="rounded-2xl border bg-card p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p dir="auto" className="min-w-0 break-words font-black">{company.name}</p>
                    <span className={`rounded-full px-2.5 py-1 text-xs font-black ${state === "active" ? "bg-secondary text-primary" : "bg-accent text-accent-foreground"}`}>{subscriptionLabels[state]}</span>
                  </div>
                  <p className="mt-1 text-sm">{company.city} · <bdi dir="ltr">+{company.whatsapp}</bdi> · {company.show_phone ? "موافقة على إظهار الرقم" : "الرقم مخبّي (بلا موافقة)"}</p>
                  <p className="mt-1 text-sm text-muted-foreground">الاشتراك: من <bdi dir="ltr">{company.sub_start}</bdi> حتى <bdi dir="ltr">{company.sub_end}</bdi> · الإعلانات النشطة: {activeOf(company.id)}/{MAX_COMPANY_ACTIVE}</p>
                  {state !== "active" && <p className="mt-1 text-sm font-bold">الإعلانات ديال هاد الشركة مخبّية دابا. مدد التاريخ باش يرجعو.</p>}
                  <button onClick={() => setCompanyForm(company)} className={`${button} mt-3`}>تعديل ولا تمديد الاشتراك</button>
                </div>
              );
          })}
        </div>
      </section>

      <section>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-black">إعلانات الآلات الجديدة ({rows.length})</h2>
          <button disabled={companies.length === 0} onClick={() => setListingForm("new")} className={primary}>+ زيد إعلان جديد</button>
        </div>
        {listingForm === "new" && <NewListingForm row={null} companies={companies} onClose={() => setListingForm(null)} onSaved={() => { setListingForm(null); void load(); }} />}
        <div className="mt-3 space-y-3">
          {rows.length === 0 && !failed && <p className="rounded-2xl border p-6 text-center text-muted-foreground">ما كاين حتى إعلان ديال آلة جديدة.</p>}
          {rows.map((row) => listingForm !== "new" && listingForm?.id === row.id
            ? <NewListingForm key={row.id} row={row} companies={companies} onClose={() => setListingForm(null)} onSaved={() => { setListingForm(null); void load(); }} />
            : <ListingRow key={row.id} row={row} company={companyOf(row.company_id)} thumb={row.photos[0] ? thumbs[row.photos[0]] : undefined} onEdit={() => setListingForm(row)} onChanged={load} />)}
        </div>
      </section>
    </div>
  );
}

function CompanyForm({ company, onClose, onSaved }: { company: Company | null; onClose: () => void; onSaved: () => void }) {
  const cities = useCities();
  const [name, setName] = useState(company?.name ?? "");
  const [city, setCity] = useState(company?.city ?? "");
  const [whatsapp, setWhatsapp] = useState(company ? `+${company.whatsapp}` : "");
  const [showPhone, setShowPhone] = useState(company?.show_phone ?? false);
  const [start, setStart] = useState(company?.sub_start ?? moroccoToday());
  const [end, setEnd] = useState(company?.sub_end ?? "");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const phone = normalizeCompanyWhatsapp(whatsapp);
    if (name.trim().length < 2) return setMsg("كتب سمية الشركة.");
    if (!city) return setMsg("اختار المدينة.");
    if (!phone) return setMsg("رقم الواتساب ماشي صحيح.");
    if (!start || !end) return setMsg("حدد تاريخ بداية ونهاية الاشتراك.");
    if (end < start) return setMsg("تاريخ النهاية خاصو يكون من بعد البداية.");
    setBusy(true); setMsg("");
    const values = { name: name.trim(), city, whatsapp: phone, show_phone: showPhone, sub_start: start, sub_end: end };
    const { error } = company
      ? await supabase.from("souk_companies").update(values).eq("id", company.id).select("id").single()
      : await supabase.from("souk_companies").insert(values).select("id").single();
    setBusy(false);
    if (error) return setMsg(newListingErrorMessage(error.message));
    onSaved();
  }

  return (
    <form onSubmit={save} className="mt-3 rounded-2xl border border-primary/40 bg-card p-4">
      <p className="font-black">{company ? "تعديل الشركة" : "شركة جديدة"}</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="block text-sm font-black">سمية الشركة
          <input required value={name} onChange={(e) => setName(e.target.value)} maxLength={80} dir="auto" className={field} />
        </label>
        <label className="block text-sm font-black">المدينة
          <select required value={city} onChange={(e) => setCity(e.target.value)} className={field}>
            <option value="">اختار المدينة</option>
            {cities.map((c) => <option key={c}>{c}</option>)}
            {city && !cities.includes(city) && <option>{city}</option>}
          </select>
        </label>
        <label className="block text-sm font-black">رقم الواتساب
          <input required type="tel" inputMode="tel" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} maxLength={20} dir="ltr" placeholder="06 00 00 00 00" className={`${field} text-end`} />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-sm font-black">بداية الاشتراك
            <input required type="date" value={start} onChange={(e) => setStart(e.target.value)} className={field} />
          </label>
          <label className="block text-sm font-black">نهاية الاشتراك
            <input required type="date" value={end} min={start} onChange={(e) => setEnd(e.target.value)} className={field} />
          </label>
        </div>
      </div>
      <label className="mt-3 flex items-start gap-2 rounded-xl border p-3 text-sm font-bold">
        <input type="checkbox" checked={showPhone} onChange={(e) => setShowPhone(e.target.checked)} className="mt-0.5 size-5 accent-primary" />
        <span>الشركة وافقات باش الرقم ديالها يبان للزبناء اللي ضغطو على "طلب عرض ثمن". بلا هاد الموافقة الزر ما كيبانش.</span>
      </label>
      {msg && <p role="alert" className="mt-3 text-sm font-bold">{msg}</p>}
      <div className="mt-3 flex gap-2">
        <button disabled={busy} className={primary}>{busy ? "…" : "حفظ"}</button>
        <button type="button" onClick={onClose} className={button}>إلغاء</button>
      </div>
    </form>
  );
}

function NewListingForm({ row, companies, onClose, onSaved }: { row: Row | null; companies: Company[]; onClose: () => void; onSaved: () => void }) {
  const [id] = useState(() => row?.id ?? crypto.randomUUID());
  const known = row ? brandsFor(row.kind).includes(row.brand) : true;
  const [companyId, setCompanyId] = useState(row?.company_id ?? (companies.length === 1 ? companies[0]?.id ?? "" : ""));
  const [kind, setKind] = useState<SoukKind>(row?.kind ?? "machine");
  const [brand, setBrand] = useState(row ? (known ? row.brand : OTHER_BRAND) : "");
  const [otherBrand, setOtherBrand] = useState(row && !known ? row.brand : "");
  const [model, setModel] = useState(row?.model ?? "");
  const [groups, setGroups] = useState(row?.groups ?? 2);
  const [description, setDescription] = useState(row?.description ?? "");
  const [photos, setPhotos] = useState<string[]>(row?.photos ?? []);
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const original = row?.photos ?? [];

  useEffect(() => {
    let active = true;
    if (row?.photos.length) void managedPhotoUrls(row.photos).then((urls) => { if (active) setPreviews((current) => ({ ...urls, ...current })); });
    return () => { active = false; };
  }, [row]);

  async function addPhotos(files: FileList | null) {
    if (!files?.length || uploading) return;
    setUploading(true); setMsg("");
    try {
      let current = photos;
      for (const file of Array.from(files).slice(0, MAX_LISTING_PHOTOS - photos.length)) {
        const { path, preview } = await uploadListingPhoto(NEW_PHOTO_OWNER, id, file);
        current = [...current, path];
        setPhotos(current);
        setPreviews((urls) => ({ ...urls, [path]: preview }));
      }
    } catch (error) {
      setMsg(error instanceof Error ? error.message : "تعذر رفع التصويرة. عاود المحاولة.");
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }
  function removePhoto(path: string) {
    setPhotos((current) => current.filter((item) => item !== path));
    if (!original.includes(path)) void removeListingPhotos([path]);
  }
  function cancel() {
    void removeListingPhotos(photos.filter((path) => !original.includes(path)));
    onClose();
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (busy || uploading) return;
    const finalBrand = (brand === OTHER_BRAND ? otherBrand : brand).trim();
    if (!companyId) return setMsg("اختار الشركة.");
    if (!finalBrand) return setMsg("اختار الماركة.");
    if (photos.length < 1) return setMsg("زيد تصويرة وحدة على الأقل.");
    setBusy(true); setMsg("");
    const values = { company_id: companyId, kind, brand: finalBrand, model: model.trim(), groups: kind === "machine" ? groups : null, description: description.trim(), photos };
    const { error } = row
      ? await supabase.from("souk_new_listings").update(values).eq("id", row.id).select("id").single()
      : await supabase.from("souk_new_listings").insert({ id, ...values }).select("id").single();
    setBusy(false);
    if (error) return setMsg(newListingErrorMessage(error.message));
    void removeListingPhotos(original.filter((path) => !photos.includes(path)));
    onSaved();
  }

  return (
    <form onSubmit={save} className="mt-3 rounded-2xl border border-primary/40 bg-card p-4">
      <p className="font-black">{row ? "تعديل الإعلان" : "إعلان آلة جديدة"}</p>
      <label className="mt-3 block text-sm font-black">الشركة
        <select required value={companyId} onChange={(e) => setCompanyId(e.target.value)} className={field}>
          <option value="">اختار الشركة</option>
          {companies.map((company) => <option key={company.id} value={company.id}>{company.name} — {company.city}</option>)}
        </select>
      </label>
      <div className="mt-3 grid grid-cols-2 gap-3">
        {kinds.map((k) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => { setKind(k); setBrand(""); setOtherBrand(""); }} className={choice(kind === k)}>{kindLabels[k]}</button>)}
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="block text-sm font-black">الماركة
          <select required value={brand} onChange={(e) => setBrand(e.target.value)} className={field}>
            <option value="">اختار الماركة</option>
            {brandsFor(kind).map((b) => <option key={b}>{b}</option>)}
            <option>{OTHER_BRAND}</option>
          </select>
        </label>
        <label className="block text-sm font-black">الموديل
          <input value={model} onChange={(e) => setModel(e.target.value)} maxLength={80} dir="auto" className={field} />
        </label>
      </div>
      {brand === OTHER_BRAND && (
        <label className="mt-3 block text-sm font-black">سمية الماركة
          <input required value={otherBrand} onChange={(e) => setOtherBrand(e.target.value)} maxLength={60} dir="auto" className={field} />
        </label>
      )}
      {kind === "machine" && (
        <fieldset className="mt-3">
          <legend className="text-sm font-black">عدد الرؤوس</legend>
          <div className="mt-1 grid grid-cols-4 gap-2">
            {[1, 2, 3, 4].map((n) => <button key={n} type="button" aria-pressed={groups === n} onClick={() => setGroups(n)} className={choice(groups === n)}>{n}</button>)}
          </div>
        </fieldset>
      )}
      <label className="mt-3 block text-sm font-black">الوصف <span className="font-normal text-muted-foreground">(اختياري)</span>
        <textarea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={DESCRIPTION_MAX} rows={3} className="mt-1 w-full rounded-xl border bg-background px-3 py-2 font-normal" />
      </label>
      <p className="mt-3 text-sm font-black">التصاور <span className="font-normal text-muted-foreground">(حتى {MAX_LISTING_PHOTOS})</span></p>
      <div className="mt-2 flex flex-wrap gap-3">
        {photos.map((path, index) => (
          <div key={path} className="relative size-20 overflow-hidden rounded-xl border bg-muted">
            {previews[path] && <img src={previews[path]} alt={`تصويرة ${index + 1}`} className="size-full object-cover" />}
            <button type="button" onClick={() => removePhoto(path)} aria-label={`حيد التصويرة ${index + 1}`} className="absolute end-1 top-1 grid size-6 place-items-center rounded-full bg-foreground/75 text-background"><X aria-hidden="true" className="size-4" /></button>
          </div>
        ))}
        {photos.length < MAX_LISTING_PHOTOS && (
          <button type="button" disabled={uploading} onClick={() => fileInput.current?.click()} className="grid size-20 place-items-center rounded-xl border-2 border-dashed border-primary bg-secondary text-xs font-bold text-primary disabled:opacity-60">
            <span className="grid place-items-center gap-1"><Camera aria-hidden="true" />{uploading ? "…" : "زيد تصويرة"}</span>
          </button>
        )}
      </div>
      <input ref={fileInput} type="file" accept="image/*" multiple hidden onChange={(e) => void addPhotos(e.target.files)} />
      {msg && <p role="alert" className="mt-3 text-sm font-bold">{msg}</p>}
      <div className="mt-4 flex gap-2">
        <button disabled={busy || uploading} className={primary}>{busy ? "…" : row ? "حفظ التعديلات" : "نشر الإعلان"}</button>
        <button type="button" onClick={cancel} className={button}>إلغاء</button>
      </div>
    </form>
  );
}

function ListingRow({ row, company, thumb, onEdit, onChanged }: { row: Row; company: Company | undefined; thumb: string | undefined; onEdit: () => void; onChanged: () => void }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const subscribed = company ? subscriptionState(company) === "active" : false;
  const visible = row.is_active && subscribed;

  async function toggle() {
    setBusy(true); setMsg("");
    const { error } = await supabase.from("souk_new_listings").update({ is_active: !row.is_active }).eq("id", row.id).select("id").single();
    setBusy(false);
    if (error) return setMsg(newListingErrorMessage(error.message));
    onChanged();
  }
  async function remove() {
    setBusy(true); setMsg("");
    const { error } = await supabase.from("souk_new_listings").delete().eq("id", row.id).select("id").single();
    setBusy(false);
    if (error) return setMsg(newListingErrorMessage(error.message));
    void removeListingPhotos(row.photos);
    onChanged();
  }

  return (
    <div className={`rounded-2xl border bg-card p-4 ${visible ? "" : "opacity-75"}`}>
      <div className="grid grid-cols-[4rem_minmax(0,1fr)] items-center gap-3">
        <div className="size-16 overflow-hidden rounded-lg bg-muted">{thumb && <img src={thumb} alt="" className="size-full object-cover" />}</div>
        <div className="min-w-0">
          <p className="truncate font-black">{listingTitle(row)} · <span dir="ltr">{brandModel(row)}</span></p>
          <p dir="auto" className="truncate text-start text-sm">{company?.name ?? "شركة محذوفة"} · {company?.city}</p>
          <p className="text-sm font-bold">{!row.is_active ? "موقّف" : subscribed ? "ظاهر فالمتجر" : "مخبّي: الاشتراك ما ساريش"}</p>
        </div>
      </div>
      <p className="mt-2 rounded-xl bg-muted px-3 py-2 text-sm">المشاهدات: <b>{row.view_count}</b> · الضغطات على "طلب عرض ثمن": <b>{row.quote_click_count}</b> <span className="text-xs text-muted-foreground">(كيشوفهم غير المدير)</span></p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {visible && <Link to="/souk/brand-new/$id" params={{ id: row.id }} className={button}>شوف</Link>}
        <button onClick={onEdit} className={button}>تعديل</button>
        <button disabled={busy} onClick={toggle} className={button}>{row.is_active ? "وقّفو" : "رجّعو نشط"}</button>
        {confirming
          ? <><button disabled={busy} onClick={remove} className="rounded-full bg-accent px-4 py-1.5 text-sm font-black text-accent-foreground disabled:opacity-50">تأكيد الحذف النهائي</button><button onClick={() => setConfirming(false)} className={button}>إلغاء</button></>
          : <button onClick={() => setConfirming(true)} className={`${button} border-accent text-accent`}>🗑 حذف</button>}
        {msg && <span role="alert" className="text-sm">{msg}</span>}
      </div>
    </div>
  );
}
