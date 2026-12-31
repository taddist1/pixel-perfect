import { siteUrl } from "@/lib/site";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Check, MessageCircle } from "lucide-react";
import technicianImage from "@/assets/blog-maintenance.jpg";
import { supabase } from "@/integrations/supabase/client";
import { trackSignUp, trackTechnicianWhatsapp } from "@/lib/analytics";
import { notifyNewSignup } from "@/lib/signup-notify.functions";
import { machineGroups, machineSkill, toggleMachineSkill } from "@/lib/technician-skills";
import { TECHNICIAN_SOURCE, localPhoneDigits, technicianLoginEmail, technicianProfile, technicianSignupSchema, technicianWhatsappUrl, type TechnicianSignup } from "@/lib/technician-signup";
import { useCities } from "@/lib/use-cities";

const T = "تسجيل تقنيي ماكينات القهوة — قهوتي";
const D = "نتا تقني ديال ماكينات القهوة؟ سجّل مجاناً فقهوتي باش المقاهي فمدينتك يلقاوك ويتواصلو معاك مباشرة.";

export const Route = createFileRoute("/tech")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: T },
      { name: "description", content: D },
      { property: "og:title", content: T },
      { property: "og:description", content: D },
      { property: "og:type", content: "website" }, { property: "og:url", content: siteUrl("/tech") },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: TechnicianLanding,
});

const benefits = ["زبناء جداد فمدينتك", "التسجيل مجاني", "المقاهي كيتواصلو معاك مباشرة"];

function SignupDataConsent() {
  return (
    <p className="text-xs leading-5 text-muted-foreground">
      بإنشاء حسابك، كتوافق على معالجة معطياتك (الاسم، الهاتف، المدينة، المهنة) من طرف منصة <span translate="no" className="notranslate">قهوتي</span> باش نربطوك بأصحاب المقاهي والمطاعم. معطياتك مخزنة عند مزود تقني فألمانيا وأمريكا. تقدر تطلب الولوج لمعطياتك ولا تصحيحها ولا حذفها عبر kahwaty.online@gmail.com. شوف <Link to="/privacy" className="font-bold text-primary underline">سياسة الخصوصية</Link>.
    </p>
  );
}

function TechnicianLanding() {
  const nav = useNavigate();
  const cities = useCities();
  const [name, setName] = useState("");
  const [phoneDigits, setPhoneDigits] = useState("");
  const [city, setCity] = useState("");
  const [skills, setSkills] = useState<string[]>([]);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [msg, setMsg] = useState("");
  const [registered, setRegistered] = useState(false);
  const [busy, setBusy] = useState(false);
  // Account exists but the profile write failed: retry the save only, never a second sign-up.
  const [pending, setPending] = useState<{ userId: string; input: TechnicianSignup } | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) nav({ to: "/account" });
    });
    // Only on arrival: a visitor who is already signed in has nothing to do here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function saveProfile(userId: string, input: TechnicianSignup) {
    const { data, error } = await supabase.from("profiles").update(technicianProfile(input)).eq("id", userId).select("id").maybeSingle();
    if (error || !data) {
      setPending({ userId, input });
      setMsg("الحساب تخلق ولكن المعلومات ما تحفظوش. اضغط «عاود الحفظ».");
      return;
    }
    setPending(null);
    setMsg("تم التسجيل ✅ جاري تحويلك لحسابك...");
    nav({ to: "/account" });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    setRegistered(false);
    if (pending) {
      setBusy(true);
      await saveProfile(pending.userId, pending.input);
      setBusy(false);
      return;
    }
    const parsed = technicianSignupSchema.safeParse({ name, phoneDigits, city, skills, password });
    if (!parsed.success) return setMsg(parsed.error.issues[0]?.message ?? "تأكد من المعلومات.");
    if (!cities.includes(parsed.data.city)) return setMsg("اختار المدينة ديالك من اللائحة.");
    setBusy(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email: technicianLoginEmail(parsed.data.phoneDigits),
        password: parsed.data.password,
        options: { data: { full_name: parsed.data.name, phone: `+212${parsed.data.phoneDigits}`, signup_source: TECHNICIAN_SOURCE } },
      });
      if (error || !data.user || data.user.identities?.length === 0) {
        if (!error || /registered/i.test(error.message)) {
          setRegistered(true);
          setMsg("هاد الرقم مسجّل من قبل.");
        } else if (error.status === 429) setMsg("تسنى دقيقة وحدة وعاود المحاولة.");
        else if (/pwned|weak/i.test(error.message)) setMsg("كلمة السر ضعيفة بزاف — اختار كلمة سر أخرى.");
        else setMsg("ما تخلقش الحساب. عاود المحاولة أو تسجّل معانا فواتساب.");
        return;
      }
      trackSignUp("phone", TECHNICIAN_SOURCE);
      window.__lovableEvents?.track?.("project.sign_up", { method: "phone", source: TECHNICIAN_SOURCE });
      void notifyNewSignup().catch(() => {});
      if (!data.session) {
        setRegistered(true);
        setMsg("الحساب تخلق. دخل برقمك وكلمة السر باش تكمل الملف.");
        return;
      }
      await saveProfile(data.user.id, parsed.data);
    } catch {
      setMsg("تعذّر الاتصال. عاود المحاولة.");
    } finally {
      setBusy(false);
    }
  }

  const input = "w-full rounded-xl border bg-background px-4 py-3 text-base";
  const phoneOk = /^[67]\d{8}$/.test(phoneDigits);

  return (
    <div className="min-h-screen bg-secondary/40">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
        <Link to="/" translate="no" className="notranslate text-2xl font-black text-primary">قهوتي</Link>
        <Link to="/auth" className="rounded-full border bg-card px-4 py-1.5 text-sm font-bold">عندك حساب؟ دخول</Link>
      </header>
      <main className="mx-auto grid max-w-5xl gap-6 px-5 pb-16 lg:grid-cols-2 lg:items-start lg:gap-10">
        <section>
          <img src={technicianImage} alt="تقني كيصلّح ماكينة إسبريسو" width={1216} height={640} fetchPriority="high" decoding="async"
            className="aspect-[16/9] w-full rounded-2xl object-cover" />
          <h1 className="mt-5 text-3xl font-black leading-snug sm:text-4xl">
            نتا تقني ديال ماكينات القهوة؟ <span className="text-primary">المقاهي كيقلبو عليك</span>
          </h1>
          <Link to="/souk" className="mt-3 inline-block rounded-full bg-secondary px-4 py-2 font-bold text-primary underline">بيع الماكينات المستعملة ديالك فقهوتي بلاش</Link>
          <ul className="mt-4 space-y-2">
            {benefits.map((line) => (
              <li key={line} className="flex items-center gap-3 text-lg font-bold">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"><Check aria-hidden="true" className="h-4 w-4" /></span>
                {line}
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-3xl border bg-card p-5 shadow-sm sm:p-7">
          <h2 className="text-xl font-black">سجّل دابا — دقيقة وحدة</h2>
          <form onSubmit={submit} className="mt-4 space-y-4" noValidate>
            <fieldset disabled={!!pending} className="space-y-4 disabled:opacity-60">
              <label className="block">
                <span className="mb-1 block text-sm font-bold">الاسم</span>
                <input className={input} autoComplete="name" maxLength={100} value={name} onChange={(e) => setName(e.target.value)} />
              </label>
              <div>
                <label htmlFor="tech-phone" className="mb-1 block text-sm font-bold">رقم واتساب</label>
                <div className="flex items-center gap-2" dir="ltr">
                  <span className="rounded-xl border bg-muted px-3 py-3 text-sm font-bold">🇲🇦 +212</span>
                  <input id="tech-phone" className={input + " flex-1"} inputMode="numeric" autoComplete="tel-national" placeholder="6XXXXXXXX"
                    value={phoneDigits} onChange={(e) => setPhoneDigits(localPhoneDigits(e.target.value))} />
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {phoneOk ? <>غادي تدخل للحساب بهاد الرقم: <span dir="ltr" className="font-bold text-foreground">0{phoneDigits}</span> — تأكد منو.</> : "بهاد الرقم غادي تدخل للحساب من بعد."}
                </p>
              </div>
              <label className="block">
                <span className="mb-1 block text-sm font-bold">المدينة</span>
                <select className={input} value={city} onChange={(e) => setCity(e.target.value)}>
                  <option value="">اختار المدينة</option>
                  {cities.map((c) => <option key={c}>{c}</option>)}
                </select>
              </label>
              <div>
                <p className="text-sm font-bold">الماركات اللي كتصلّح <span className="font-normal text-muted-foreground">(اختياري، اختار بزاف)</span></p>
                {machineGroups.map((group, index) => (
                  <details key={group.id} open={index === 0} className="mt-2 rounded-xl border bg-background p-3">
                    <summary className="cursor-pointer text-sm font-bold">{group.label}</summary>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {group.brands.map((brand) => {
                        const value = machineSkill(group.id, brand);
                        const on = skills.includes(value);
                        return (
                          <button type="button" key={brand} aria-pressed={on} aria-label={`${group.label}: ${brand}`} dir="ltr" translate="no"
                            onClick={() => setSkills(toggleMachineSkill(skills, value, !on))}
                            className={`notranslate rounded-full border px-3 py-2 text-sm font-bold ${on ? "border-primary bg-primary text-primary-foreground" : "bg-card"}`}>
                            {brand}
                          </button>
                        );
                      })}
                    </div>
                  </details>
                ))}
              </div>
              <div>
                <label htmlFor="tech-password" className="mb-1 block text-sm font-bold">كلمة السر <span className="font-normal text-muted-foreground">(6 حروف على الأقل)</span></label>
                <div className="flex items-center gap-2">
                  <input id="tech-password" className={input + " flex-1"} dir="ltr" type={showPassword ? "text" : "password"} autoComplete="new-password" maxLength={72}
                    value={password} onChange={(e) => setPassword(e.target.value)} />
                  <button type="button" onClick={() => setShowPassword(!showPassword)} aria-pressed={showPassword} className="rounded-xl border px-3 py-3 text-sm font-bold">
                    {showPassword ? "خبّي" : "بيّن"}
                  </button>
                </div>
              </div>
            </fieldset>
            <button disabled={busy} className="w-full rounded-xl bg-primary py-4 text-lg font-black text-primary-foreground disabled:opacity-60">
              {busy ? "جاري التسجيل…" : pending ? "عاود الحفظ" : "سجّل مجاناً"}
            </button>
            <SignupDataConsent />
            {msg && <p role="status" className="text-center text-sm font-bold">{msg}</p>}
            {registered && <Link to="/auth" className="block rounded-xl border-2 border-primary py-3 text-center font-bold text-primary">دخل لحسابك</Link>}
          </form>
          <div className="mt-6 border-t pt-5 text-center">
            <p className="text-sm font-bold">صعيب عليك تكتب؟</p>
            <a href={technicianWhatsappUrl()} target="_blank" rel="noopener noreferrer"
              onClick={() => { trackTechnicianWhatsapp(); window.__lovableEvents?.track?.("project.technician_whatsapp_click", {}); }}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl border-2 border-primary py-3 font-black text-primary">
              <MessageCircle aria-hidden="true" className="h-5 w-5" /> تسجّل معانا فواتساب
            </a>
          </div>
        </section>
      </main>
    </div>
  );
}
