import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Camera, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { DESCRIPTION_MAX, MAX_LISTING_PHOTOS } from "@/lib/souk";
import {
  COFFEE_PHOTO_OWNER, MAX_COMPANY_COFFEE_ACTIVE, coffeeErrorMessage, coffeeKindLabels, coffeeKinds, roastLabels, roasts, type CoffeeKind, type Roast,
} from "@/lib/souk-coffee";
import { subscriptionLabels, subscriptionState, type Company } from "@/lib/souk-new";
import { managedPhotoUrls, removeListingPhotos, uploadListingPhoto } from "@/lib/souk-photos";

type Row = { id: string; company_id: string; kind: CoffeeKind; name: string; quantity: string; min_order: string; origin: string; roast: Roast | null; description: string; photos: string[]; is_active: boolean; view_count: number; quote_click_count: number; created_at: string };

const field = "mt-1 h-11 w-full rounded-xl border bg-background px-3 font-normal";
const button = "rounded-full border px-4 py-1.5 text-sm font-bold";
const primary = "rounded-full bg-primary px-5 py-2 text-sm font-black text-primary-foreground disabled:opacity-60";
const choice = (on: boolean) => `rounded-xl border px-3 py-2.5 font-black ${on ? "border-primary bg-secondary text-primary ring-1 ring-primary" : "bg-background"}`;

/** Admin-only: coffee products of the same subscribed companies, with private counters. */
export function CoffeeProductsAdmin() {
  const queryClient = useQueryClient();
  const [companies, setCompanies] = useState<Company[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const [failed, setFailed] = useState(false);
  const [form, setForm] = useState<Row | "new" | null>(null);

  async function load() {
    const [c, p] = await Promise.all([
      supabase.from("souk_companies").select("id,name,city,whatsapp,show_phone,sub_start,sub_end").order("name").limit(500),
      supabase.from("souk_coffee_products").select("id,company_id,kind,name,quantity,min_order,origin,roast,description,photos,is_active,view_count,quote_click_count,created_at").order("created_at", { ascending: false }).limit(1000),
    ]);
    setFailed(!!c.error || !!p.error);
    const list = (p.data ?? []) as Row[];
    setCompanies(c.data ?? []); setRows(list);
    setThumbs(await managedPhotoUrls(list.flatMap((row) => row.photos.slice(0, 1))));
    void queryClient.invalidateQueries({ queryKey: ["souk", "coffee"] });
  }
  useEffect(() => { void load(); }, []);

  const companyOf = (id: string) => companies.find((company) => company.id === id);
  const activeOf = (id: string) => rows.filter((row) => row.company_id === id && row.is_active).length;
  const done = () => { setForm(null); void load(); };

  return (
    <div className="mt-6 space-y-6">
      {failed && <p role="alert" className="rounded-2xl border p-4 text-center">تعذر تحميل منتوجات القهوة. عاود المحاولة.</p>}
      <p className="rounded-2xl border bg-card p-4 text-sm">هاد القسم كيشوفوه غير الموزعين والتقنيين. الشركات هي نفسها ديال "آلات جديدة": زيد الشركة ولا مدد الاشتراك ديالها من تبويب "آلات جديدة". كل شركة حتى {MAX_COMPANY_COFFEE_ACTIVE} منتوج مفعل.</p>

      <section>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-black">منتوجات القهوة ({rows.length})</h2>
          <button disabled={companies.length === 0} onClick={() => setForm("new")} className={primary}>+ زيد منتوج</button>
        </div>
        {companies.length === 0 && !failed && <p className="mt-3 rounded-2xl border p-6 text-center text-muted-foreground">ما كاين حتى شركة. زيد الشركة من تبويب "آلات جديدة" قبل ما تزيد المنتوجات ديالها.</p>}
        {form === "new" && <ProductForm row={null} companies={companies} activeOf={activeOf} onClose={() => setForm(null)} onSaved={done} />}
        <div className="mt-3 space-y-3">
          {rows.length === 0 && companies.length > 0 && !failed && <p className="rounded-2xl border p-6 text-center text-muted-foreground">ما كاين حتى منتوج ديال القهوة.</p>}
          {rows.map((row) => form !== "new" && form?.id === row.id
            ? <ProductForm key={row.id} row={row} companies={companies} activeOf={activeOf} onClose={() => setForm(null)} onSaved={done} />
            : <ProductRow key={row.id} row={row} company={companyOf(row.company_id)} thumb={row.photos[0] ? thumbs[row.photos[0]] : undefined} onEdit={() => setForm(row)} onChanged={load} />)}
        </div>
      </section>
    </div>
  );
}

function ProductForm({ row, companies, activeOf, onClose, onSaved }: { row: Row | null; companies: Company[]; activeOf: (id: string) => number; onClose: () => void; onSaved: () => void }) {
  const [id] = useState(() => row?.id ?? crypto.randomUUID());
  const [companyId, setCompanyId] = useState(row?.company_id ?? (companies.length === 1 ? companies[0]?.id ?? "" : ""));
  const [kind, setKind] = useState<CoffeeKind>(row?.kind ?? "beans");
  const [name, setName] = useState(row?.name ?? "");
  const [quantity, setQuantity] = useState(row?.quantity ?? "");
  const [minOrder, setMinOrder] = useState(row?.min_order ?? "");
  const [origin, setOrigin] = useState(row?.origin ?? "");
  const [roast, setRoast] = useState<Roast | null>(row?.roast ?? null);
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
        const { path, preview } = await uploadListingPhoto(COFFEE_PHOTO_OWNER, id, file);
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
    if (!companyId) return setMsg("اختار الشركة.");
    if (name.trim().length < 2) return setMsg("كتب سمية المنتوج.");
    if (!quantity.trim()) return setMsg("كتب الوزن ولا الكمية.");
    if (!minOrder.trim()) return setMsg("كتب أقل كمية للطلب.");
    if (photos.length < 1) return setMsg("زيد تصويرة وحدة على الأقل.");
    setBusy(true); setMsg("");
    const values = { company_id: companyId, kind, name: name.trim(), quantity: quantity.trim(), min_order: minOrder.trim(), origin: origin.trim(), roast, description: description.trim(), photos };
    const { error } = row
      ? await supabase.from("souk_coffee_products").update(values).eq("id", row.id).select("id").single()
      : await supabase.from("souk_coffee_products").insert({ id, ...values }).select("id").single();
    setBusy(false);
    if (error) return setMsg(coffeeErrorMessage(error.message));
    void removeListingPhotos(original.filter((path) => !photos.includes(path)));
    onSaved();
  }

  return (
    <form onSubmit={save} className="mt-3 rounded-2xl border border-primary/40 bg-card p-4">
      <p className="font-black">{row ? "تعديل المنتوج" : "منتوج قهوة جديد"}</p>
      <label className="mt-3 block text-sm font-black">الشركة
        <select required value={companyId} onChange={(e) => setCompanyId(e.target.value)} className={field}>
          <option value="">اختار الشركة</option>
          {companies.map((company) => <option key={company.id} value={company.id}>{company.name} — {company.city} ({activeOf(company.id)}/{MAX_COMPANY_COFFEE_ACTIVE})</option>)}
        </select>
      </label>
      <fieldset className="mt-3">
        <legend className="text-sm font-black">النوع</legend>
        <div className="mt-1 grid grid-cols-3 gap-2 sm:grid-cols-5">
          {coffeeKinds.map((k) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} className={choice(kind === k)}>{coffeeKindLabels[k]}</button>)}
        </div>
      </fieldset>
      <label className="mt-3 block text-sm font-black">سمية المنتوج
        <input required value={name} onChange={(e) => setName(e.target.value)} maxLength={80} dir="auto" className={field} />
      </label>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="block text-sm font-black">الوزن أو الكمية
          <input required value={quantity} onChange={(e) => setQuantity(e.target.value)} maxLength={40} dir="auto" placeholder="مثلا: 1 كيلو" className={field} />
        </label>
        <label className="block text-sm font-black">أقل كمية للطلب
          <input required value={minOrder} onChange={(e) => setMinOrder(e.target.value)} maxLength={40} dir="auto" placeholder="مثلا: 5 كيلو" className={field} />
        </label>
      </div>
      <label className="mt-3 block text-sm font-black">الأصل / الخلطة <span className="font-normal text-muted-foreground">(اختياري)</span>
        <input value={origin} onChange={(e) => setOrigin(e.target.value)} maxLength={80} dir="auto" placeholder="مثلا: 70% أرابيكا، 30% روبوستا" className={field} />
      </label>
      <fieldset className="mt-3">
        <legend className="text-sm font-black">درجة التحميص <span className="font-normal text-muted-foreground">(اختياري)</span></legend>
        <div className="mt-1 grid grid-cols-3 gap-2">
          {roasts.map((r) => <button key={r} type="button" aria-pressed={roast === r} onClick={() => setRoast(roast === r ? null : r)} className={choice(roast === r)}>{roastLabels[r]}</button>)}
        </div>
      </fieldset>
      <label className="mt-3 block text-sm font-black">الوصف <span className="font-normal text-muted-foreground">(اختياري، حتى {DESCRIPTION_MAX} حرف)</span>
        <textarea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={DESCRIPTION_MAX} rows={3} className="mt-1 w-full rounded-xl border bg-background px-3 py-2 font-normal" />
      </label>
      <p className="mt-3 text-sm font-black">التصاور <span className="font-normal text-muted-foreground">(من 1 حتى {MAX_LISTING_PHOTOS})</span></p>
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
      <p className="mt-3 text-xs text-muted-foreground">بلا ثمن: الزبون كيطلب الثمن من الشركة فالواتساب.</p>
      {msg && <p role="alert" className="mt-3 text-sm font-bold">{msg}</p>}
      <div className="mt-4 flex gap-2">
        <button disabled={busy || uploading} className={primary}>{busy ? "…" : row ? "حفظ التعديلات" : "نشر المنتوج"}</button>
        <button type="button" onClick={cancel} className={button}>إلغاء</button>
      </div>
    </form>
  );
}

function ProductRow({ row, company, thumb, onEdit, onChanged }: { row: Row; company: Company | undefined; thumb: string | undefined; onEdit: () => void; onChanged: () => void }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const state = company ? subscriptionState(company) : null;
  const visible = row.is_active && state === "active";

  async function toggle() {
    setBusy(true); setMsg("");
    const { error } = await supabase.from("souk_coffee_products").update({ is_active: !row.is_active }).eq("id", row.id).select("id").single();
    setBusy(false);
    if (error) return setMsg(coffeeErrorMessage(error.message));
    onChanged();
  }
  async function remove() {
    setBusy(true); setMsg("");
    const { error } = await supabase.from("souk_coffee_products").delete().eq("id", row.id).select("id").single();
    setBusy(false);
    if (error) return setMsg(coffeeErrorMessage(error.message));
    void removeListingPhotos(row.photos);
    onChanged();
  }

  return (
    <div className={`rounded-2xl border bg-card p-4 ${visible ? "" : "opacity-75"}`}>
      <div className="grid grid-cols-[4rem_minmax(0,1fr)] items-center gap-3">
        <div className="size-16 overflow-hidden rounded-lg bg-muted">{thumb && <img src={thumb} alt="" className="size-full object-cover" />}</div>
        <div className="min-w-0">
          <p dir="auto" className="truncate text-start font-black">{row.name}</p>
          <p className="truncate text-sm">{coffeeKindLabels[row.kind]} · {row.quantity} · أقل كمية: {row.min_order}</p>
          <p dir="auto" className="truncate text-start text-sm">{company?.name ?? "شركة محذوفة"} · {company?.city}</p>
          <p className="text-sm font-bold">{!row.is_active ? "موقّف" : state === "active" ? "ظاهر للموزعين والتقنيين" : `مخبّي: ${state ? subscriptionLabels[state] : "بلا شركة"}`}</p>
        </div>
      </div>
      <p className="mt-2 rounded-xl bg-muted px-3 py-2 text-sm">المشاهدات: <b>{row.view_count}</b> · طلبات الثمن: <b>{row.quote_click_count}</b> <span className="text-xs text-muted-foreground">(كيشوفهم غير المدير)</span></p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {visible && <Link to="/souk/coffee/$id" params={{ id: row.id }} className={button}>شوف</Link>}
        <button onClick={onEdit} className={button}>تعديل</button>
        <button disabled={busy} onClick={toggle} className={button}>{row.is_active ? "وقّفو" : "رجّعو مفعل"}</button>
        {confirming
          ? <><button disabled={busy} onClick={remove} className="rounded-full bg-accent px-4 py-1.5 text-sm font-black text-accent-foreground disabled:opacity-50">تأكيد الحذف النهائي</button><button onClick={() => setConfirming(false)} className={button}>إلغاء</button></>
          : <button onClick={() => setConfirming(true)} className={`${button} border-accent text-accent`}>🗑 حذف</button>}
        {msg && <span role="alert" className="text-sm">{msg}</span>}
      </div>
    </div>
  );
}
