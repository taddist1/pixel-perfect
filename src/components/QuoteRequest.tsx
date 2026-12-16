import { useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { QUOTE_LIMIT_MESSAGE, savedQuoteRequestSchema, type QuoteRequestInput } from "@/lib/quote-requests";
import { saveWhatsappQuoteRequest } from "@/lib/quote-requests.functions";
import { addProductPhoto, canAddProductPhoto, MAX_PRODUCT_PHOTOS, productPhotoUrls, removeProductPhoto } from "@/lib/product-photos";

const field = "w-full min-w-0 rounded-xl border bg-background px-3 py-2 text-sm";
const empty: QuoteRequestInput = { business_name: "", city: "", products: "", quantity: "", notes: "" };

export function ProductPhotos({ profileId, photos }: { profileId: string | null | undefined; photos: string[] | null | undefined }) {
  const items = productPhotoUrls(profileId, photos);
  if (!items.length) return null;
  return (
    <div className="mt-3">
      <p className="text-sm font-bold text-primary">صور المنتوجات</p>
      <div className="mt-2 grid grid-cols-3 gap-2">
        {items.map(({ path, url }) => (
          <a key={path} href={url} target="_blank" rel="noopener noreferrer" className="block aspect-square overflow-hidden rounded-xl border bg-muted">
            <img src={url} alt="صورة منتوج" loading="lazy" className="h-full w-full object-cover" />
          </a>
        ))}
      </div>
    </div>
  );
}

export function ProductPhotosEditor({ userId, photos, onChange }: { userId: string; photos: string[]; onChange: (photos: string[]) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const items = productPhotoUrls(userId, photos);

  async function add(files: FileList) {
    setBusy(true); setMsg("");
    let current = photos;
    try {
      for (const file of Array.from(files)) {
        current = await addProductPhoto(userId, file, current);
        onChange(current);
      }
      setMsg("تحفظات صور المنتوجات ✓");
    } catch (error) {
      setMsg(error instanceof Error ? error.message : "تعذر رفع الصورة. عاود المحاولة.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }
  async function remove(path: string) {
    setBusy(true); setMsg("");
    try { onChange(await removeProductPhoto(userId, path, photos)); }
    catch (error) { setMsg(error instanceof Error ? error.message : "تعذر حذف الصورة."); }
    finally { setBusy(false); }
  }

  return (
    <fieldset className="min-w-0 space-y-3 border-t pt-4">
      <legend className="px-1 font-black">صور المنتوجات</legend>
      <p className="text-sm text-muted-foreground">زيد حتى {MAX_PRODUCT_PHOTOS} صور ديال المنتوجات ديالك. كيبانو لأصحاب المقاهي مع الملف ديالك.</p>
      {items.length > 0 && (
        <div className="grid grid-cols-3 gap-2">
          {items.map(({ path, url }) => (
            <div key={path} className="relative aspect-square overflow-hidden rounded-xl border bg-muted">
              <img src={url} alt="صورة منتوج" className="h-full w-full object-cover" />
              <button type="button" disabled={busy} onClick={() => remove(path)} aria-label="حذف الصورة"
                className="absolute end-1 top-1 rounded-full bg-background/90 px-2 py-0.5 text-xs font-bold text-destructive disabled:opacity-50">حذف</button>
            </div>
          ))}
        </div>
      )}
      <button type="button" disabled={busy || !canAddProductPhoto(photos)} onClick={() => input.current?.click()}
        className="w-full rounded-xl border-2 border-dashed px-4 py-3 text-sm font-bold disabled:opacity-50">
        {busy ? "جاري الحفظ…" : canAddProductPhoto(photos) ? `📷 رفع صور المنتوجات (${photos.length}/${MAX_PRODUCT_PHOTOS})` : `وصلتي للحد الأقصى (${MAX_PRODUCT_PHOTOS} صور)`}
      </button>
      <input ref={input} type="file" accept="image/*" multiple hidden aria-label="اختيار صور المنتوجات" disabled={busy}
        onChange={(e) => e.target.files?.length && add(e.target.files)} />
      {msg && <p role="status" className="text-sm">{msg}</p>}
    </fieldset>
  );
}

export function QuoteRequestButton({ distributor }: { distributor: { id: string | null; full_name: string | null; phone: string | null; company_name?: string | null } }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<QuoteRequestInput>(empty);
  const [msg, setMsg] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [savedUrl, setSavedUrl] = useState("");
  const requestId = useRef<string | null>(null);
  const pending = useRef(false);
  const saveRequest = useServerFn(saveWhatsappQuoteRequest);
  if (!distributor.phone || !distributor.id) return null;
  const target = distributor.company_name?.trim() || distributor.full_name || "";

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (pending.current || !distributor.id) return;
    const parsed = savedQuoteRequestSchema.safeParse({ ...form, phone: contactPhone });
    if (!parsed.success) return setMsg(parsed.error.issues[0]?.message ?? "راجع المعلومات.");
    pending.current = true;
    setBusy(true); setMsg("");
    requestId.current ??= crypto.randomUUID();
    const popup = window.open("about:blank", "_blank");
    if (popup) popup.opener = null;
    try {
      const result = await saveRequest({ data: { ...parsed.data, id: requestId.current, distributor_id: distributor.id } });
      setSavedUrl(result.url);
      if (popup) popup.location.replace(result.url);
      setOpen(false);
      setMsg("تحفظ الطلب عند الموزّع فالمنصة. باش تصيفط الرسالة حتى فواتساب، اضغط «إرسال» تما.");
    } catch (error) {
      popup?.close();
      const limited = error instanceof Error && error.message.includes(QUOTE_LIMIT_MESSAGE);
      setMsg(limited ? QUOTE_LIMIT_MESSAGE : "تعذر حفظ الطلب. عاود المحاولة؛ واتساب ما تحلش.");
    } finally { pending.current = false; setBusy(false); }
  }

  const set = (key: keyof QuoteRequestInput, value: string) => setForm((current) => ({ ...current, [key]: value }));

  return (
    <div className="mt-4">
      {!open ? (
        <Button type="button" variant="secondary" onClick={() => { setMsg(""); setSavedUrl(""); requestId.current = null; setOpen(true); }} className="w-full">🧾 طلب عرض ثمن</Button>
      ) : (
        <form onSubmit={send} className="space-y-2 rounded-lg border p-3">
          <fieldset disabled={busy} className="min-w-0 space-y-2">
          <p className="text-sm font-black">طلب عرض ثمن{target ? ` من ${target}` : ""}</p>
          <input className={field} required maxLength={120} placeholder="اسم المقهى أو المشروع" value={form.business_name} onChange={(e) => set("business_name", e.target.value)} />
          <input className={field} required maxLength={80} placeholder="مدينة التسليم" value={form.city} onChange={(e) => set("city", e.target.value)} />
          <input className={field} type="tel" required maxLength={30} aria-label="هاتف التواصل" placeholder="هاتف التواصل" value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} />
          <textarea className={field} required maxLength={500} rows={2} placeholder="المنتوجات المطلوبة: حبوب، مطحونة، كبسولات، العلامة…" value={form.products} onChange={(e) => set("products", e.target.value)} />
          <input className={field} required maxLength={120} placeholder="الكمية التقريبية (مثلاً 20 كيلو فالشهر)" value={form.quantity} onChange={(e) => set("quantity", e.target.value)} />
          <textarea className={field} maxLength={1000} rows={2} placeholder="ملاحظات (اختياري)" value={form.notes} onChange={(e) => set("notes", e.target.value)} />
          <div className="flex gap-2">
            <Button type="submit" className="h-auto flex-1 whitespace-normal">{busy ? "جاري حفظ الطلب…" : "إرسال عبر واتساب"}</Button>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>إلغاء</Button>
          </div>
          <p className="text-xs text-muted-foreground">بالإرسال، كتشارك تفاصيل الطلب ورقمك مع الموزع وكتحفظ نسخة عنده فالمنصة.</p>
          </fieldset>
        </form>
      )}
      {msg && <p role="status" className="mt-2 text-xs">{msg}</p>}
      {savedUrl && <Button asChild variant="outline" className="mt-2"><a href={savedUrl} target="_blank" rel="noopener noreferrer">فتح واتساب</a></Button>}
    </div>
  );
}
