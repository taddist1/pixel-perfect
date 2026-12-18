import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Camera, ShieldCheck, X } from "lucide-react";
import { SoukHeader } from "@/components/souk/SoukHeader";
import { SoukRules } from "@/components/souk/SoukRules";
import { supabase } from "@/integrations/supabase/client";
import { trackSoukListingCreated } from "@/lib/analytics";
import {
  DESCRIPTION_MAX, LOW_PRICE_WARNING, MAX_LISTING_PHOTOS, OTHER_BRAND, WARRANTY_NOTE, brandsFor, canOfferWarranty, conditionLabels, isLowPrice, conditions, kindLabels, kinds,
  listingErrorMessage, sellerLabels, sellerType, warrantyLabels, warrantyOptions, type SellerType, type SoukCondition, type SoukKind, type WarrantyMonths,
} from "@/lib/souk";
import { managedPhotoUrls, removeListingPhotos, uploadListingPhoto } from "@/lib/souk-photos";
import { useCities } from "@/lib/use-cities";

const T = "زيد إعلان فالسوق — قهوتي";
const D = "بيع الماكينة ولا الطحانة المستعملة ديالك فقهوتي بلاش.";

export const Route = createFileRoute("/_authenticated/souk/new")({
  staticData: { sitemap: false },
  validateSearch: (search: Record<string, unknown>): { edit?: string } => {
    const edit = search["edit"];
    return typeof edit === "string" && /^[0-9a-f-]{36}$/i.test(edit) ? { edit } : {};
  },
  head: () => ({ meta: [
    { title: T }, { name: "description", content: D }, { name: "robots", content: "noindex" },
    { property: "og:title", content: T }, { property: "og:description", content: D },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: ListingForm,
});

type Form = {
  kind: SoukKind; brand: string; otherBrand: string; model: string; groups: number; condition: SoukCondition;
  description: string; warranty: WarrantyMonths | null; city: string; price: string;
};
const empty: Form = { kind: "machine", brand: "", otherBrand: "", model: "", groups: 2, condition: "good", description: "", warranty: null, city: "", price: "" };
const card = "rounded-2xl border bg-card p-4";
const field = "mt-1 h-12 w-full rounded-xl border bg-background px-3";
const choice = (on: boolean) => `rounded-xl border px-3 py-3 font-black ${on ? "border-primary bg-secondary text-primary ring-1 ring-primary" : "bg-background"}`;

function ListingForm() {
  const { user } = Route.useRouteContext();
  const { edit } = Route.useSearch();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const cities = useCities();
  const [listingId] = useState(() => edit ?? crypto.randomUUID());
  const [ownerId, setOwnerId] = useState(user.id);
  const [type, setType] = useState<SellerType>("user");
  const [sellerName, setSellerName] = useState("");
  const [sellerProfession, setSellerProfession] = useState("");
  const [sellerCity, setSellerCity] = useState("");
  const [hasPhone, setHasPhone] = useState(true);
  const [hidesPhone, setHidesPhone] = useState(false);
  const [phone, setPhone] = useState("");
  const [consent, setConsent] = useState(false);
  const [form, setForm] = useState<Form>(empty);
  const [photos, setPhotos] = useState<string[]>([]);
  const [original, setOriginal] = useState<string[]>([]);
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const [state, setState] = useState<"loading" | "ready" | "missing">("loading");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((current) => ({ ...current, [key]: value }));

  useEffect(() => {
    let active = true;
    (async () => {
      let owner = user.id;
      if (edit) {
        const { data: row } = await supabase.from("souk_listings").select("*").eq("id", edit).maybeSingle();
        if (!active) return;
        if (!row) return setState("missing");
        owner = row.owner_id;
        const kind = row.kind as SoukKind;
        const known = brandsFor(kind).includes(row.brand);
        setForm({
          kind, brand: known ? row.brand : OTHER_BRAND, otherBrand: known ? "" : row.brand, model: row.model, groups: row.groups ?? 2,
          condition: row.condition as SoukCondition, description: row.description, warranty: (row.warranty_months as WarrantyMonths | null) ?? null,
          city: row.city, price: String(row.price_mad),
        });
        setPhotos(row.photos); setOriginal(row.photos); setConsent(row.phone_consent);
        const urls = await managedPhotoUrls(row.photos);
        if (active) setPreviews(urls);
      }
      // The seller type always follows the listing owner's account, also when an admin edits.
      const { data: profile } = await supabase.from("profiles").select("full_name,account_type,profession,city,phone,hide_phone").eq("id", owner).maybeSingle();
      if (!active) return;
      setOwnerId(owner);
      setType(sellerType(profile));
      setSellerName(profile?.full_name?.trim() || "بلا اسم");
      setSellerProfession(profile?.profession?.trim() || "");
      setSellerCity(profile?.city?.trim() || "");
      setHasPhone(!!profile?.phone?.trim());
      setHidesPhone(!!profile?.hide_phone && owner === user.id);
      if (!edit && profile?.city) setForm((current) => ({ ...current, city: current.city || profile.city || "" }));
      setState("ready");
    })();
    return () => { active = false; };
  }, [edit, user.id]);

  async function addPhotos(files: FileList | null) {
    if (!files?.length || uploading) return;
    setUploading(true); setMsg("");
    try {
      let current = photos;
      for (const file of Array.from(files).slice(0, MAX_LISTING_PHOTOS - photos.length)) {
        const { path, preview } = await uploadListingPhoto(ownerId, listingId, file);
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
    // New uploads are removed at once; saved photos are removed only after the change is saved.
    if (!original.includes(path)) void removeListingPhotos([path]);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (saving || uploading) return;
    const brand = (form.brand === OTHER_BRAND ? form.otherBrand : form.brand).trim();
    const price = Number(form.price.replace(/\s/g, ""));
    if (photos.length < 1) return setMsg("زيد تصويرة وحدة على الأقل.");
    if (!brand) return setMsg("اختار الماركة.");
    if (!form.city) return setMsg("اختار المدينة.");
    if (!Number.isInteger(price) || price < 1) return setMsg("كتب الثمن بالدرهم، رقم صحيح.");
    if (!edit && !hasPhone && phone.replace(/\D/g, "").length < 9) return setMsg("زيد رقم الواتساب ديالك باش الزبون يتواصل معاك.");
    if (hidesPhone && !consent) return setMsg("خاصك توافق باش الزبناء ديال هاد الإعلان يقدرو ياخدو الرقم ديالك.");
    setSaving(true); setMsg("");
    if (!edit && !hasPhone) {
      const { error } = await supabase.from("profiles").update({ phone: phone.trim(), updated_at: new Date().toISOString() }).eq("id", user.id).select("id").single();
      if (error) { setSaving(false); return setMsg("تعذر حفظ رقم الواتساب. عاود المحاولة."); }
      setHasPhone(true);
    }
    const values = {
      kind: form.kind, brand, model: form.model.trim(), groups: form.kind === "machine" ? form.groups : null, condition: form.condition,
      description: form.description.trim(), warranty_months: canOfferWarranty(type) ? form.warranty : null, city: form.city, price_mad: price, photos,
      ...(hidesPhone ? { phone_consent: consent } : {}),
    };
    const { error } = edit
      ? await supabase.from("souk_listings").update(values).eq("id", edit).select("id").single()
      : await supabase.from("souk_listings").insert({ id: listingId, owner_id: user.id, ...values }).select("id").single();
    setSaving(false);
    if (error) return setMsg(listingErrorMessage(error.message));
    void removeListingPhotos(original.filter((path) => !photos.includes(path)));
    if (!edit) trackSoukListingCreated();
    await queryClient.invalidateQueries({ queryKey: ["souk"] });
    if (!edit) navigate({ to: "/souk/$id", params: { id: listingId } });
    else if (ownerId === user.id) navigate({ to: "/account", hash: "souk" });
    else navigate({ to: "/admin/moderation" });
  }

  if (state === "loading") return <p className="p-10 text-center">…</p>;
  if (state === "missing") return <p className="p-10 text-center">هاد الإعلان ما بقاش موجود. <Link to="/souk" className="text-primary underline">السوق</Link></p>;

  const brands = brandsFor(form.kind);
  return (
    <div className="min-h-screen bg-muted pb-10">
      <SoukHeader back="/souk" title={edit ? "عدّل الإعلان" : "زيد إعلان جديد"} />
      <form onSubmit={submit} className="mx-auto max-w-2xl space-y-4 px-4 py-5">
        <div className="flex items-center gap-3 rounded-2xl border border-primary/30 bg-secondary p-4">
          <ShieldCheck aria-hidden="true" className="size-7 shrink-0 text-primary" />
          <div>
            <p className="font-black">كتبيع بصفة: {sellerLabels[type]}</p>
            <p className="text-sm text-muted-foreground">كيتاخد من نوع حسابك، والإعلان غايبان بعلامة "{sellerLabels[type]}"</p>
            <p className="mt-2 text-sm font-bold">حساب البائع: <span dir="auto">{sellerName}</span></p>
            {sellerProfession && <p className="text-sm">المهنة: {sellerProfession}</p>}
            {sellerCity && <p className="text-sm">مدينة البائع: {sellerCity}</p>}
            <p className="text-xs text-muted-foreground">الاسم والمهنة والمدينة كيتاخدو من ملف صاحب الإعلان. رقم الواتساب حتى هو من نفس الملف وكيبقى محمي.</p>
            {!edit && <Link to="/account" className="mt-1 inline-block text-sm font-bold text-primary underline">شوف حسابك قبل النشر</Link>}
          </div>
        </div>

        <SoukRules />

        <section className={card}>
          <h2 className="font-black">التصاور <span className="text-sm font-normal text-muted-foreground">(حتى {MAX_LISTING_PHOTOS} تصاور)</span></h2>
          <div className="mt-3 flex flex-wrap gap-3">
            {photos.map((path, index) => (
              <div key={path} className="relative size-24 overflow-hidden rounded-xl border bg-muted">
                {previews[path] && <img src={previews[path]} alt={`تصويرة ${index + 1}`} className="size-full object-cover" />}
                {index === 0 && <span className="absolute inset-x-0 bottom-0 bg-primary py-0.5 text-center text-xs font-bold text-primary-foreground">الرئيسية</span>}
                <button type="button" onClick={() => removePhoto(path)} aria-label={`حيد التصويرة ${index + 1}`} className="absolute end-1 top-1 grid size-6 place-items-center rounded-full bg-foreground/75 text-background"><X aria-hidden="true" className="size-4" /></button>
              </div>
            ))}
            {photos.length < MAX_LISTING_PHOTOS && (
              <button type="button" disabled={uploading} onClick={() => fileInput.current?.click()} className="grid size-24 place-items-center rounded-xl border-2 border-dashed border-primary bg-secondary text-sm font-bold text-primary disabled:opacity-60">
                <span className="grid place-items-center gap-1"><Camera aria-hidden="true" />{uploading ? "…" : "زيد تصويرة"}</span>
              </button>
            )}
          </div>
          <input ref={fileInput} type="file" accept="image/*" multiple hidden onChange={(e) => void addPhotos(e.target.files)} />
          <p className="mt-2 text-xs text-muted-foreground">صوّر الماكينة من القدام، الجناب، والرؤوس</p>
        </section>

        <fieldset className={card}>
          <legend className="sr-only">شنو كتبيع؟</legend>
          <p className="font-black" aria-hidden="true">شنو كتبيع؟</p>
          <div className="mt-3 grid grid-cols-2 gap-3">
            {kinds.map((kind) => <button key={kind} type="button" aria-pressed={form.kind === kind} onClick={() => setForm((current) => ({ ...current, kind, brand: "", otherBrand: "" }))} className={choice(form.kind === kind)}>{kindLabels[kind]}</button>)}
          </div>
        </fieldset>

        <section className={card}>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block font-black">الماركة
              <select required value={form.brand} onChange={(e) => set("brand", e.target.value)} className={`${field} font-normal`}>
                <option value="">اختار الماركة</option>
                {brands.map((brand) => <option key={brand}>{brand}</option>)}
                <option>{OTHER_BRAND}</option>
              </select>
            </label>
            <label className="block font-black">الموديل
              <input value={form.model} onChange={(e) => set("model", e.target.value)} maxLength={80} dir="auto" className={`${field} font-normal`} />
            </label>
          </div>
          {form.brand === OTHER_BRAND && (
            <label className="mt-3 block font-black">سمية الماركة
              <input required value={form.otherBrand} onChange={(e) => set("otherBrand", e.target.value)} maxLength={60} dir="auto" className={`${field} font-normal`} />
            </label>
          )}
          {form.kind === "machine" && (
            <fieldset className="mt-4">
              <legend className="font-black">عدد الرؤوس</legend>
              <div className="mt-2 grid grid-cols-4 gap-2">
                {[1, 2, 3, 4].map((n) => <button key={n} type="button" aria-pressed={form.groups === n} onClick={() => set("groups", n)} className={choice(form.groups === n)}>{n}</button>)}
              </div>
            </fieldset>
          )}
        </section>

        <section className={card}>
          <fieldset>
            <legend className="font-black">الحالة</legend>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {conditions.map((c) => <button key={c} type="button" aria-pressed={form.condition === c} onClick={() => set("condition", c)} className={`${choice(form.condition === c)} text-sm`}>{conditionLabels[c]}</button>)}
            </div>
          </fieldset>
          <label className="mt-4 block font-black">وصف قصير <span className="text-sm font-normal text-muted-foreground">(اختياري)</span>
            <textarea value={form.description} onChange={(e) => set("description", e.target.value)} maxLength={DESCRIPTION_MAX} rows={3} placeholder="مثلا: تبدلو الجوانات والبومبة، خدامة مزيان، مراجعة كاملة..." className="mt-1 w-full rounded-xl border bg-background px-3 py-2 font-normal" />
          </label>
        </section>

        {canOfferWarranty(type) && (
          <section className={card}>
            <label className="flex items-center justify-between gap-3 font-black">
              <span>كتعطي ضمانة؟ <span className="text-sm font-normal text-muted-foreground">(غير للتقنيين)</span></span>
              <input type="checkbox" role="switch" checked={form.warranty !== null} onChange={(e) => set("warranty", e.target.checked ? 3 : null)} className="size-6 accent-primary" />
            </label>
            {form.warranty !== null && (
              <div className="mt-3 grid grid-cols-3 gap-2">
                {warrantyOptions.map((months) => <button key={months} type="button" aria-pressed={form.warranty === months} onClick={() => set("warranty", months)} className={`${choice(form.warranty === months)} text-sm`}>{warrantyLabels[months]}</button>)}
              </div>
            )}
            <p className="mt-2 text-xs text-muted-foreground">{WARRANTY_NOTE}</p>
          </section>
        )}

        <section className={card}>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block font-black">المدينة
              <select required value={form.city} onChange={(e) => set("city", e.target.value)} className={`${field} font-normal`}>
                <option value="">اختار المدينة</option>
                {cities.map((city) => <option key={city}>{city}</option>)}
                {form.city && !cities.includes(form.city) && <option>{form.city}</option>}
              </select>
            </label>
            <label className="block font-black">الثمن <span className="text-sm font-normal text-muted-foreground">(درهم)</span>
              <input required inputMode="numeric" value={form.price} onChange={(e) => set("price", e.target.value.replace(/[^\d\s]/g, ""))} maxLength={10} dir="ltr" aria-describedby="low-price-warning" className={`${field} text-end font-normal`} />
            </label>
          </div>
          {isLowPrice(form.price) && <p id="low-price-warning" role="status" className="mt-2 rounded-xl border border-accent/40 bg-accent/5 p-3 text-sm font-bold">{LOW_PRICE_WARNING}</p>}
          {!edit && (
            <div className="mt-4">
              {hasPhone ? (
                <>
                  <p className="font-black">رقم الواتساب</p>
                  <p dir="ltr" className="mt-1 flex h-12 items-center rounded-xl border bg-muted px-3 text-end text-muted-foreground">+212 • •• •• •• ••</p>
                </>
              ) : (
                <label className="block font-black">رقم الواتساب
                  <input required type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={20} dir="ltr" placeholder="06 00 00 00 00" className={`${field} text-end font-normal`} />
                </label>
              )}
              <p className="mt-1 text-xs text-muted-foreground">كيتاخد من البروفايل ديالك، والزبون كيتواصل معاك نيشان. الرقم ما كيبانش فالصفحة.</p>
            </div>
          )}
          {hidesPhone && (
            <label className="mt-3 flex items-start gap-2 rounded-xl border border-accent/40 bg-accent/5 p-3 text-sm font-bold">
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 size-5 accent-primary" />
              <span>الرقم ديالك مخبّي فالبروفايل. إلا نشرتي هاد الإعلان، الزبناء المسجلين اللي بغاو يتواصلو على هاد الإعلان غادي يقدرو ياخدو الرقم. الرقم يبقى مخبّي فباقي المنصة. موافق.</span>
            </label>
          )}
        </section>

        {msg && <p role="alert" className="rounded-xl border border-accent/40 bg-card p-3 text-center text-sm font-bold">{msg}</p>}
        <button disabled={saving || uploading} className="w-full rounded-xl bg-primary py-4 text-lg font-black text-primary-foreground disabled:opacity-60">{saving ? "جاري الحفظ…" : edit ? "حفظ التعديلات" : "نشر الإعلان"}</button>
      </form>
    </div>
  );
}
