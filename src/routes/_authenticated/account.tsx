import { useCities } from "@/lib/use-cities";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { professions } from "@/lib/constants";
import { flushPush } from "@/lib/push.functions";
import { enablePush, pushSupported } from "@/lib/push-client";
import { reviewAverage, trustScore } from "@/lib/trust";
import { isAbusive } from "@/lib/moderation";
import { ChangePassword } from "@/components/ChangePassword";
import { uploadProfileAvatar } from "@/lib/profile-avatar";
import { registrationSupportUrl } from "@/lib/profile-followup";
import { registrationStatus, shouldShowRegistrationStatus } from "@/lib/registrations";
import { toast } from "sonner";
import { MessageCircle } from "lucide-react";
import { TechnicianSkills, MachineSkillsSummary } from "@/components/TechnicianSkills";
import { isTechnician, isMachineSkill } from "@/lib/technician-skills";
import { isCoffeeDistributor, normalizeDistributorProfile, type DistributorProfile } from "@/lib/distributor-profile";
import { DistributorProfileFields, DistributorProfileSummary } from "@/components/DistributorProfile";
import { ProductPhotosEditor } from "@/components/QuoteRequest";
import { SavedQuoteRequests } from "@/components/SavedQuoteRequests";
import { MyListings } from "@/components/souk/MyListings";
import { MemberBell } from "@/components/JobAlerts";
import { keepProfessionSkills, skillsForProfession } from "@/lib/profession-skills";

function ReplyBox({ id, onDone }: { id: string; onDone: () => void }) {
  const [t, setT] = useState("");
  const [m, setM] = useState("");
  async function send() {
    if (isAbusive(t)) return setM("⚠️ الرد فيه كلام غير لائق.");
    if (!confirm("الرد كيتنشر مرة وحدة وما يمكنش يتبدل. متأكد؟")) return;
    const { error } = await supabase.from("reviews").update({ reply: t.trim() }).eq("id", id);
    if (error) return setM("وقع خطأ");
    onDone();
  }
  return (
    <div className="mt-2 flex gap-2">
      <input value={t} onChange={(e) => setT(e.target.value)} maxLength={500} placeholder="رد مهني (مرة وحدة)…" className="flex-1 rounded-lg border bg-background px-3 py-1.5 text-sm" />
      <button disabled={!t.trim()} onClick={send} className="rounded-full bg-primary px-4 text-sm font-bold text-primary-foreground disabled:opacity-50">رد</button>
      {m && <span className="text-xs">{m}</span>}
    </div>
  );
}

export const Route = createFileRoute("/_authenticated/account")({
  staticData: { sitemap: false },
  head: () => ({ meta: [{ title: "حسابي — قهوتي" }, { name: "description", content: "ملفك الشخصي في قهوتي" }, { property: "og:title", content: "حسابي — قهوتي" }, { property: "og:description", content: "ملفك الشخصي في قهوتي" }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Account,
});

type P = DistributorProfile & { full_name: string | null; city: string | null; phone: string | null; hide_phone?: boolean; account_type: "owner" | "seeker" | null; profession: string | null; experience_years: number | null; avatar_url: string | null; is_available: boolean; skills: string[] };

function Account() {
  const cities = useCities();
  const { user } = Route.useRouteContext();
  const nav = useNavigate();
  const [p, setP] = useState<P | null>(null);
  const [avatar, setAvatar] = useState<string>();
  const [msg, setMsg] = useState("");
  const [saved, setSaved] = useState<P | null>(null);
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [uploading, setUploading] = useState(false);
  const photoInput = useRef<HTMLInputElement>(null);
  const uploadPending = useRef(false);

  useEffect(() => {
    supabase.from("user_roles").select("role").eq("user_id", user.id).eq("role", "admin").then(({ data }) => {
      setIsAdmin((data?.length ?? 0) > 0);
    });
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle().then(({ data }) => {
      const v = (data ?? { full_name: null, city: null, phone: null, account_type: null, profession: null, experience_years: null, avatar_url: null, is_available: true, skills: [], product_photos: [] }) as P;
      setP(v);
      setSaved(v);
      if (v.avatar_url) supabase.storage.from("avatars").createSignedUrl(v.avatar_url, 3600).then(({ data }) => setAvatar(data?.signedUrl));
    });
  }, [user.id]);

  useEffect(() => () => {
    if (avatar?.startsWith("blob:")) URL.revokeObjectURL(avatar);
  }, [avatar]);

  async function upload(f: File) {
    if (uploadPending.current) return;
    uploadPending.current = true;
    setUploading(true);
    setMsg("");
    try {
      const { path, preview } = await uploadProfileAvatar(user.id, f);
      setP((x) => x && { ...x, avatar_url: path });
      setSaved((x) => x && { ...x, avatar_url: path });
      setAvatar(preview);
      setMsg("تحفظات الصورة الشخصية ✓");
    } catch (error) {
      setMsg(error instanceof Error ? error.message : "تعذر رفع الصورة. عاود المحاولة.");
    } finally {
      uploadPending.current = false;
      setUploading(false);
      if (photoInput.current) photoInput.current.value = "";
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!p || uploadPending.current) return;
    const profile = { ...p, ...normalizeDistributorProfile(p), skills: keepProfessionSkills(p.skills ?? [], p.profession), product_photos: p.product_photos ?? [] };
    const { error } = await supabase.from("profiles").upsert({ id: user.id, ...profile, updated_at: new Date().toISOString() });
    if (error) return setMsg("وقع خطأ، حاول مرة أخرى");
    setMsg("تم الحفظ ✓");
    setP(profile);
    setSaved(profile);
    const result = registrationStatus(p);
    if (result.complete) toast.success(result.message, { duration: 10000 });
    else if (shouldShowRegistrationStatus(isAdmin, result.complete)) toast.warning(result.message, { duration: 15000, className: "registration-incomplete-toast" });
    nav({ to: p.account_type === "owner" ? "/post-job" : "/jobs" });
  }

  if (!p) return <div className="p-10 text-center">...</div>;
  const set = (k: keyof P, v: unknown) => setP({ ...p, [k]: v });
  const input = "w-full rounded-xl border bg-card px-4 py-3";
  const status = registrationStatus(saved ?? p);

  return (
    <div className="mx-auto max-w-2xl px-5 py-8">
      <div className="flex items-center justify-between">
        <Link to="/" translate="no" className="notranslate text-2xl font-black text-primary">قهوتي</Link>
        <div className="flex flex-wrap items-center justify-end gap-3 text-sm">
          <MemberBell userId={user.id} />
          <Link to="/jobs" className="underline">الوظائف</Link>
          <Link to="/souk" className="underline">السوق</Link>
          {p.account_type === "owner" && <Link to="/post-job" className="underline">نشر وظيفة</Link>}
          <button onClick={async () => { await supabase.auth.signOut(); nav({ to: "/" }); }} className="underline">خروج</button>
        </div>
      </div>
      <h1 className="mt-8 text-3xl font-black">ملفي الشخصي</h1>
      {shouldShowRegistrationStatus(isAdmin, status.complete) && <div role="status" className={`mt-4 rounded-2xl border-2 p-4 ${status.complete ? "border-primary" : "border-accent"} bg-card`}>
        <p className="font-black">{status.complete ? "تمت عملية التسجيل بنجاح ✓" : "التسجيل ديالك باقي ناقص"}</p>
        {status.complete
          ? <p className="mt-1 text-sm text-muted-foreground">الملف ديالك مكتمل وجاهز.</p>
          : <>
              <p className="mt-1 text-sm text-muted-foreground">كمّل هاد المعلومات ومن بعد اضغط «حفظ»:</p>
              <ul className="mt-2 list-inside list-disc text-sm font-bold">{status.missing.map((field) => <li key={field}>{field}</li>)}</ul>
            </>}
      </div>}
      <ChangePassword />
      <Button asChild variant="outline" className="mt-3 max-w-full whitespace-normal text-start">
        <a href={registrationSupportUrl()} target="_blank" rel="noopener noreferrer">
          <MessageCircle aria-hidden="true" /> مساعدة في إكمال التسجيل عبر واتساب
        </a>
      </Button>
      {isAdmin && (
        <div className="mt-4 rounded-2xl border-2 border-accent bg-card p-4">
          <p className="text-sm font-black text-accent">لوحة الإدارة</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link to="/admin/articles" className="rounded-full bg-primary px-4 py-2 text-sm font-bold text-primary-foreground">مولّد المقالات</Link>
            <Link to="/admin/videos" className="rounded-full bg-primary px-4 py-2 text-sm font-bold text-primary-foreground">إدارة الفيديوهات</Link>
            <Link to="/admin/registrations" className="rounded-full bg-primary px-4 py-2 text-sm font-bold text-primary-foreground">متابعة التسجيلات</Link>
            <Link to="/admin/moderation" className="rounded-full bg-primary px-4 py-2 text-sm font-bold text-primary-foreground">التقييمات والثقة</Link>
            <Link to="/admin/settings" className="rounded-full bg-primary px-4 py-2 text-sm font-bold text-primary-foreground">⚙️ الإعدادات</Link>
          </div>
        </div>
      )}
      <form onSubmit={save} className="mt-6 space-y-4 rounded-3xl border bg-card p-6">
        <div className="flex items-center gap-4">
          <div className="h-20 w-20 overflow-hidden rounded-full bg-muted">{avatar && <img src={avatar} alt="الصورة الشخصية" className="h-full w-full object-cover" />}</div>
          <Button type="button" variant="outline" disabled={uploading} onClick={() => photoInput.current?.click()}>
            {uploading ? "جاري رفع الصورة…" : "تغيير الصورة"}
          </Button>
          <input ref={photoInput} type="file" accept="image/*" aria-label="اختيار الصورة الشخصية" hidden disabled={uploading} onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          {(["owner", "seeker"] as const).map((t) => (
            <button type="button" key={t} onClick={() => set("account_type", t)}
              className={`rounded-xl border-2 p-4 font-bold ${p.account_type === t ? "border-primary bg-primary text-primary-foreground" : ""}`}>
              {t === "owner" ? "صاحب مشروع" : "أبحث عن عمل"}
            </button>
          ))}
        </div>
        <input className={input} placeholder="الاسم الكامل" value={p.full_name ?? ""} onChange={(e) => set("full_name", e.target.value)} />
        <select className={input} value={p.city ?? ""} onChange={(e) => set("city", e.target.value)}>
          <option value="">اختر المدينة</option>{cities.map((c) => <option key={c}>{c}</option>)}
        </select>
        <input className={input} dir="ltr" placeholder="06XXXXXXXX" value={p.phone ?? ""} onChange={(e) => set("phone", e.target.value)} />
        {p.account_type === "seeker" && (isCoffeeDistributor(p.profession) ? (
          <p className="text-xs text-muted-foreground">رقم الموزّع كيبان للجميع باش يوصلوك طلبات عروض الثمن.</p>
        ) : (
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1" checked={!!p.hide_phone} onChange={(e) => set("hide_phone", e.target.checked)} />
            <span>إخفاء رقم الهاتف ديالي <span className="block text-xs text-muted-foreground">الرقم ما كيبانش للزوار؛ المسجلين فقط كيطلبوه واحد بواحد. إلا خبّيتيه، ما يقدر حتى واحد يطلبو.</span></span>
          </label>
        ))}
        {p.account_type === "seeker" && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <select className={input} aria-label="المهنة" value={p.profession ?? ""} onChange={(e) => {
                const profession = e.target.value;
                setP({ ...p, profession, skills: keepProfessionSkills(p.skills ?? [], profession) });
              }}>
                <option value="">المهنة</option>{professions.map((c) => <option key={c}>{c}</option>)}
              </select>
              <input className={input} type="number" min={0} placeholder="سنوات الخبرة" value={p.experience_years ?? ""} onChange={(e) => set("experience_years", e.target.value ? Number(e.target.value) : null)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button type="button" onClick={() => set("is_available", true)}
                className={`rounded-xl border-2 p-3 font-bold ${p.is_available ? "border-primary bg-primary text-primary-foreground" : ""}`}>
                🟢 متاح الآن
              </button>
              <button type="button" onClick={() => set("is_available", false)}
                className={`rounded-xl border-2 p-3 font-bold ${!p.is_available ? "border-accent bg-accent text-accent-foreground" : ""}`}>
                ⏸ مشغول حالياً
              </button>
            </div>
            <div className="rounded-xl border bg-muted/50 p-3">
              <p className="mb-2 text-sm font-bold">{p.profession ? `مهارات ${p.profession} (اختياري)` : "مهاراتك (اختياري)"}</p>
              {!p.profession && <p className="text-sm text-muted-foreground">اختار المهنة أولاً باش تبان المهارات الخاصة بها.</p>}
              <div className="flex flex-wrap gap-2">
                {skillsForProfession(p.profession).map((s) => {
                  const on = (p.skills ?? []).includes(s);
                  return (
                    <button type="button" key={s} aria-pressed={on}
                      onClick={() => set("skills", on ? (p.skills ?? []).filter((x) => x !== s) : [...(p.skills ?? []), s])}
                      className={`rounded-full border px-3 py-1 text-sm font-bold ${on ? "border-primary bg-primary text-primary-foreground" : "bg-card"}`}>
                      {s}
                    </button>
                  );
                })}
              </div>
            </div>
            {isTechnician(p.profession) && <TechnicianSkills skills={p.skills ?? []} onChange={(skills) => set("skills", skills)} />}
            {isCoffeeDistributor(p.profession) && <DistributorProfileFields value={p} onChange={(key, value) => set(key, value)} />}
            {isCoffeeDistributor(p.profession) && <ProductPhotosEditor userId={user.id} photos={p.product_photos ?? []} onChange={(photos) => { setP((x) => x && { ...x, product_photos: photos }); setSaved((x) => x && { ...x, product_photos: photos }); }} />}
          </>
        )}
        <Button type="submit" disabled={uploading} className="h-auto w-full whitespace-normal rounded-xl py-3 font-black">{p.account_type === "owner" ? "حفظ ونشر وظيفة ←" : "حفظ وتصفح الوظائف ←"}</Button>
        {msg && <p className="text-center text-sm">{msg}</p>}
      </form>
      <MyListings userId={user.id} />
      <PushToggle />
      {p.account_type === "seeker" && isCoffeeDistributor(p.profession) && <SavedQuoteRequests userId={user.id} />}
      {p.account_type && <MyRequests userId={user.id} role={p.account_type} />}
      {p.account_type === "owner" && <MyJobs userId={user.id} />}
      {p.account_type === "seeker" && <SeekerExtras userId={user.id} p={p} avatar={avatar} />}
    </div>
  );
}

function completion(p: P) {
  const checks = [p.full_name, p.city, p.phone, p.avatar_url, p.profession, p.experience_years != null ? "x" : null, p.skills.length ? "x" : null];
  const done = checks.filter(Boolean).length;
  return { pct: Math.round((done / checks.length) * 100), missing: [
    !p.full_name && "الاسم", !p.city && "المدينة", !p.phone && "الهاتف", !p.avatar_url && "الصورة",
    !p.profession && "المهنة", p.experience_years == null && "سنوات الخبرة", !p.skills.length && "المهارات",
  ].filter(Boolean) as string[] };
}

type Review = { id: string; author_name: string; rating: number; comment: string; created_at: string; reply: string | null; is_hidden: boolean };

function SeekerExtras({ userId, p, avatar }: { userId: string; p: P; avatar: string | undefined }) {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [adjustment, setAdjustment] = useState(0);
  const load = () => supabase.from("reviews").select("id,author_name,rating,comment,created_at,reply,is_hidden").eq("seeker_id", userId).order("created_at", { ascending: false })
    .then(({ data }) => setReviews((data ?? []) as Review[]));
  useEffect(() => {
    load();
    supabase.from("public_trust_adjustments" as never).select("adjustment").eq("seeker_id", userId).maybeSingle().then(({ data }) => setAdjustment((data as { adjustment: number } | null)?.adjustment ?? 0));
  }, [userId]);
  const { pct, missing } = completion(p);
  const average = reviewAverage(reviews);
  const avg = average == null ? null : average.toFixed(1);
  const trust = trustScore({ profile: { ...p, avatar_url: p.avatar_url }, ratingAvg: average, adjustment });

  return (
    <div className="mt-6 space-y-6">
      <section className="rounded-3xl border bg-card p-6">
        <div className="flex items-center justify-between"><h2 className="font-black">مؤشر الثقة</h2><span className="font-black text-primary">{trust.icon} {trust.score}/100 · {trust.label}</span></div>
        <div className="mt-3 h-3 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-accent transition-all" style={{ width: `${trust.score}%` }} /></div>
        <p className="mt-2 text-xs text-muted-foreground">إكمال الملف 40% · متوسط التقييمات الظاهرة 60% · طلبات التواصل ما كتأثرش على النتيجة</p>
      </section>

      <section className="rounded-3xl border bg-card p-6">
        <div className="flex items-center justify-between"><h2 className="font-black">اكتمال ملفك</h2><span className="font-black text-primary">{pct}%</span></div>
        <div className="mt-3 h-3 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary transition-all" style={{ width: `${pct}%` }} /></div>
        {missing.length > 0
          ? <p className="mt-2 text-sm text-muted-foreground">زيد: {missing.join("، ")} — باش تبان فالأول فالبحث.</p>
          : <p className="mt-2 text-sm font-bold text-primary">ملفك كامل ✓</p>}
      </section>

      <section className="rounded-3xl border bg-card p-6">
        <h2 className="font-black">بطاقتي كما يراها الناس</h2>
        <div className="mt-4 flex items-center gap-4 rounded-2xl border p-4">
          <div className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-full bg-muted text-xl font-black">
            {avatar ? <img src={avatar} alt="" className="h-full w-full object-cover" /> : (p.full_name?.[0] ?? "؟")}
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-black">{p.full_name || "بدون اسم"}</p>
            <p className="text-sm text-muted-foreground">{p.profession || "—"} · {p.city || "—"} · {p.experience_years ?? 0} سنوات</p>
            <div className="mt-1 flex flex-wrap gap-1">
              {p.is_available && <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-bold text-primary-foreground">🟢 متاح الآن</span>}
              {avg && <span className="rounded-full border px-2 py-0.5 text-xs font-bold">★ {avg}</span>}
              {keepProfessionSkills(p.skills, p.profession).filter((s) => !isMachineSkill(s)).map((s) => <span key={s} className="rounded-full bg-muted px-2 py-0.5 text-xs">{s}</span>)}
            </div>
            {isTechnician(p.profession) && <MachineSkillsSummary skills={p.skills} />}
            {isCoffeeDistributor(p.profession) && <DistributorProfileSummary profile={p} profileId={userId} />}
          </div>
        </div>
        <Link to="/seekers" className="mt-3 inline-block text-sm font-bold text-primary underline">شوفها فصفحة الكفاءات ←</Link>
      </section>

      <section className="rounded-3xl border bg-card p-6">
        <div className="flex items-center justify-between"><h2 className="font-black">تقييماتي</h2>{avg && <span className="font-black text-primary">★ {avg} / 5 ({reviews.length})</span>}</div>
        {reviews.length === 0 ? <p className="mt-3 text-sm text-muted-foreground">مازال ما عندك تقييمات. طلب من المشغلين ديالك يقيموك من صفحة مدينتك.</p> : (
          <ul className="mt-3 space-y-3">
            {reviews.map((r) => (
              <li key={r.id} className="rounded-xl border p-3">
                <div className="flex justify-between text-sm"><b>{r.author_name}</b><span className="text-primary">{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}</span></div>
                {r.comment && <p className="mt-1 text-sm">{r.comment}</p>}
                {r.reply ? <p className="mt-2 rounded-lg bg-muted p-2 text-sm"><b>ردّك:</b> {r.reply}</p> : <ReplyBox id={r.id} onDone={load} />}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

type MyJob = { id: string; title: string; business_name: string; city: string; created_at: string; is_filled: boolean };

function MyJobs({ userId }: { userId: string }) {
  const queryClient = useQueryClient();
  const [msg, setMsg] = useState("");
  const { data, isLoading, isError } = useQuery({
    queryKey: ["jobs", "owned", userId],
    queryFn: async () => {
      const { data, error } = await supabase.from("jobs").select("id,title,business_name,city,created_at,is_filled").eq("owner_id", userId).order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
    refetchInterval: 60_000,
  });
  const jobs = data ?? [];
  const count = data?.length ?? (isError ? "—" : "…");

  async function toggle(j: MyJob) {
    const { error } = await supabase.from("jobs").update({ is_filled: !j.is_filled }).eq("id", j.id);
    if (error) return setMsg("تعذّر تغيير حالة الإعلان، عاود المحاولة.");
    setMsg("");
    await queryClient.invalidateQueries({ queryKey: ["jobs"] });
  }
  async function remove(j: MyJob) {
    if (!confirm("واش متأكد بغيتي تحذف هاد الإعلان؟")) return;
    const { error } = await supabase.from("jobs").delete().eq("id", j.id);
    if (error) return setMsg("تعذّر حذف الإعلان، عاود المحاولة.");
    setMsg("");
    await queryClient.invalidateQueries({ queryKey: ["jobs"] });
  }

  return (
    <section className="mt-6 rounded-3xl border bg-card p-6">
      <div className="flex items-center justify-between"><h2 className="font-black">وظائفي المنشورة ({count})</h2><Link to="/post-job" className="text-sm font-bold text-primary underline">+ وظيفة جديدة</Link></div>
      {msg && <p role="alert" className="mt-3 text-sm">{msg}</p>}
      {isLoading ? <p>...</p> : isError && jobs.length === 0 ? <p role="alert">تعذّر تحميل إعلاناتك، عاود المحاولة بعد قليل.</p> : jobs.length === 0 ? <p className="mt-3 text-sm text-muted-foreground">مازال ما نشرتي حتى وظيفة.</p> : (
        <ul className="mt-3 space-y-3">
          {jobs.map((j) => (
            <li key={j.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3">
              <div>
                <p className="font-bold">{j.title} {j.is_filled && <span className="rounded-full bg-muted px-2 py-0.5 text-xs">مكتملة</span>}</p>
                <p className="text-xs text-muted-foreground">{j.business_name} · {j.city} · {new Date(j.created_at).toLocaleDateString("ar-MA")}</p>
              </div>
              <div className="flex gap-2">
                <Button variant={j.is_filled ? "default" : "outline"} onClick={() => toggle(j)} className="rounded-full px-3 py-1 text-sm font-bold">
                  {j.is_filled ? "رجّعها شاغرة" : "✓ لقيت شي واحد"}
                </Button>
                <Button variant="outline" onClick={() => remove(j)} className="rounded-full border-accent px-3 py-1 text-sm font-bold text-accent">حذف</Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function PushToggle() {
  const [state, setState] = useState("");
  const [granted, setGranted] = useState(false);
  useEffect(() => { setGranted(pushSupported() && Notification.permission === "granted"); }, []);
  async function on() {
    const r = await enablePush();
    setState(r === "ok" ? "✅ تفعّلات الإشعارات فهاد الجهاز" : r === "denied" ? "رفضتي الإذن — فعّلو من إعدادات المتصفح" : r === "unsupported" ? "هاد المتصفح ما كيدعمش الإشعارات. فآيفون: زيد الموقع للشاشة الرئيسية أولاً (مشاركة ← إضافة إلى الشاشة الرئيسية)" : "سجّل الدخول أولاً");
    if (r === "ok") setGranted(true);
  }
  return (
    <section className="mt-6 rounded-3xl border bg-card p-6">
      <h2 className="font-black">📱 إشعارات الهاتف</h2>
      <p className="mt-1 text-sm text-muted-foreground">توصل بالوظائف الجديدة فمدينتك، وبالطلبات والردود، حتى والموقع مسدود.</p>
      <button onClick={on} className="mt-3 rounded-full bg-primary px-5 py-2 text-sm font-bold text-primary-foreground">
        {granted ? "إعادة تفعيل فهاد الجهاز" : "فعّل الإشعارات"}
      </button>
      {state && <p className="mt-2 text-sm">{state}</p>}
    </section>
  );
}

type Req = { id: string; seeker_id: string; owner_id: string; owner_name: string; message: string; status: string; reply: string | null; created_at: string };

function MyRequests({ userId, role }: { userId: string; role: "owner" | "seeker" }) {
  const [rows, setRows] = useState<Req[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const load = () => supabase.from("job_requests").select("*").eq(role === "owner" ? "owner_id" : "seeker_id", userId).order("created_at", { ascending: false })
    .then(async ({ data }) => {
      const list = (data ?? []) as Req[];
      setRows(list);
      if (role === "owner" && list.length) {
        const { data: s } = await supabase.from("public_seekers").select("id,full_name").in("id", list.map((r) => r.seeker_id));
        setNames(Object.fromEntries((s ?? []).map((x) => [x.id!, x.full_name ?? ""])));
      }
    });
  useEffect(() => { load(); }, [userId, role]);

  async function answer(r: Req, status: "accepted" | "declined") {
    await supabase.from("job_requests").update({ status, reply: drafts[r.id]?.trim() || null }).eq("id", r.id);
    flushPush().catch(() => {});
    load();
  }
  const label: Record<string, string> = { pending: "⏳ فانتظار الرد", accepted: "✅ مقبول", declined: "✖ مرفوض" };

  return (
    <section className="mt-6 rounded-3xl border bg-card p-6">
      <h2 className="font-black">{role === "owner" ? "الطلبات اللي صيفطت" : "طلبات العمل اللي وصلاتك"} ({rows.length})</h2>
      {rows.length === 0 ? <p className="mt-3 text-sm text-muted-foreground">{role === "owner" ? "صيفط طلب لشي كفاءة من صفحة الكفاءات." : "مازال ما وصلك حتى طلب."}</p> : (
        <ul className="mt-3 space-y-3">
          {rows.map((r) => (
            <li key={r.id} className="rounded-xl border p-3 text-sm">
              <div className="flex flex-wrap justify-between gap-2">
                <b>{role === "owner" ? `إلى: ${names[r.seeker_id] ?? "كفاءة"}` : `من: ${r.owner_name || "صاحب مشروع"}`}</b>
                <span className="text-xs">{label[r.status]} · {new Date(r.created_at).toLocaleDateString("ar-MA")}</span>
              </div>
              <p className="mt-1 whitespace-pre-line">{r.message}</p>
              {r.reply && <p className="mt-2 rounded-lg bg-muted p-2">💬 الرد: {r.reply}</p>}
              {role === "seeker" && r.status === "pending" && (
                <div className="mt-2 space-y-2">
                  <input value={drafts[r.id] ?? ""} onChange={(e) => setDrafts({ ...drafts, [r.id]: e.target.value })} placeholder="رد قصير (اختياري)" className="w-full rounded-lg border bg-background px-3 py-2" />
                  <div className="flex gap-2">
                    <button onClick={() => answer(r, "accepted")} className="rounded-full bg-primary px-4 py-1.5 font-bold text-primary-foreground">قبول</button>
                    <button onClick={() => answer(r, "declined")} className="rounded-full border border-accent px-4 py-1.5 font-bold text-accent">رفض</button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
