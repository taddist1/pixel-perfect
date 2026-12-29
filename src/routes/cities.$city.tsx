import { siteUrl } from "@/lib/site";
import { SeekerContact } from "@/components/SeekerContact";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { openJobsQueryOptions } from "@/lib/jobs-query";
import { supabase } from "@/integrations/supabase/client";
import { whatsappUrl } from "@/lib/whatsapp";
import { criteria, type CriterionKey } from "@/lib/trust";
import { isAbusive } from "@/lib/moderation";
import { MachineFilter, MachineSkillsSummary } from "@/components/TechnicianSkills";
import { isMachineSkill, isTechnician, matchesMachine } from "@/lib/technician-skills";
import { isCoffeeDistributor, type DistributorProfile } from "@/lib/distributor-profile";
import { DistributorProfileSummary } from "@/components/DistributorProfile";
import { QuoteRequestButton } from "@/components/QuoteRequest";
import { keepProfessionSkills } from "@/lib/profession-skills";
import { isReviewWaiting, reviewOpensAt, reviewWaitMessage } from "@/lib/review-wait";

export const Route = createFileRoute("/cities/$city")({
  staticData: { sitemap: true },
  head: ({ params }) => {
    const c = params.city;
    const T = `وظائف وكفاءات المقاهي في ${c} — قهوتي`;
    const D = `عروض عمل، بارستا، ندلاء وتقنيو آلات القهوة في ${c}. تواصل مباشر عبر واتساب، بلا وسيط.`;
    return {
      meta: [
        { title: T },
        { name: "description", content: D },
        { property: "og:title", content: T },
        { property: "og:description", content: D },
        { property: "og:type", content: "website" },
        { property: "og:url", content: siteUrl(`/cities/${c}`) },
        { name: "twitter:card", content: "summary" },
      ],
    };
  },
  component: CityPage,
});

type Seeker = DistributorProfile & { id: string; full_name: string | null; profession: string | null; experience_years: number | null; phone: string | null; can_contact?: boolean | null; is_available: boolean | null; skills: string[] | null };
type Review = { id: string; author_name: string; author_type: "owner" | "seeker" | null; rating: number; comment: string; created_at: string; reply: string | null; quality: number | null; commitment: number | null; communication: number | null; professionalism: number | null; public_seekers: { full_name: string | null; profession: string | null } | null };
const REVIEW_SELECT = "id,author_name,author_type,rating,comment,created_at,reply,quality,commitment,communication,professionalism,public_seekers!inner(full_name,profession,city)";

function CityPage() {
  const { city } = Route.useParams();
  const jobsQuery = useQuery(openJobsQueryOptions(city));
  const jobs = jobsQuery.data?.jobs ?? [];
  const jobsCount = jobsQuery.data?.count ?? (jobsQuery.isError ? "—" : "…");
  const [seekers, setSeekers] = useState<Seeker[]>([]);
  const [machineGroup, setMachineGroup] = useState("");
  const [machineBrand, setMachineBrand] = useState("");
  const [reviews, setReviews] = useState<Review[]>([]);
  const [user, setUser] = useState<{ id: string } | null>(null);
  const [myName, setMyName] = useState("");
  const [myAccountType, setMyAccountType] = useState<string | null>(null);
  const [rvSeeker, setRvSeeker] = useState("");
  const [eligible, setEligible] = useState<string[]>([]);
  const [acceptedAt, setAcceptedAt] = useState<Record<string, string | null>>({});
  const [crit, setCrit] = useState<Record<CriterionKey, number>>({ quality: 5, commitment: 5, communication: 5, professionalism: 5 });
  const [rvComment, setRvComment] = useState("");
  const [rvMsg, setRvMsg] = useState("");
  const [tab, setTab] = useState<"jobs" | "seekers" | "reviews">("seekers");

  useEffect(() => {
    supabase.from("public_seekers").select("id,full_name,profession,experience_years,phone,can_contact,is_available,skills,company_name,distribution_products,distribution_brands,distribution_areas,order_terms,product_photos").eq("city", city).then(({ data }) => {
      const rows = (data ?? []) as Seeker[];
      setSeekers(rows);
      if (rows.length) setRvSeeker(rows[0]?.id ?? "");
    });
    supabase.from("reviews").select(REVIEW_SELECT).eq("public_seekers.city", city).order("created_at", { ascending: false }).then(({ data }) => setReviews((data ?? []) as unknown as Review[]));
    supabase.auth.getUser().then(({ data: { user: u } }) => {
      if (!u) return;
      setUser({ id: u.id });
      supabase.from("profiles").select("full_name,account_type").eq("id", u.id).maybeSingle().then(({ data: p }) => {
        setMyName((p?.full_name as string) ?? "");
        setMyAccountType((p?.account_type as string) ?? null);
      });
    });
  }, [city]);

  useEffect(() => {
    if (!user || myAccountType !== "owner") return;
    supabase.from("job_requests").select("seeker_id,replied_at").eq("owner_id", user.id).eq("status", "accepted").then(({ data }) => {
      const ids = [...new Set((data ?? []).map((r) => r.seeker_id))];
      // Earliest acceptance per person: the 24-hour wait counts from it.
      const times: Record<string, string | null> = {};
      for (const r of data ?? []) {
        const cur = times[r.seeker_id];
        if (r.replied_at && (!cur || r.replied_at < cur)) times[r.seeker_id] = r.replied_at;
        else if (cur === undefined) times[r.seeker_id] = null;
      }
      setAcceptedAt(times);
      setEligible(ids);
      setRvSeeker((cur) => (ids.includes(cur) ? cur : ids.find((id) => seekers.some((s) => s.id === id)) ?? ""));
    });
  }, [user, myAccountType, seekers]);

  async function submitReview(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !rvSeeker) return;
    if (rvComment && isAbusive(rvComment)) return setRvMsg("⚠️ التعليق فيه كلام غير لائق — عدّلو من فضلك.");
    const vals = Object.values(crit);
    const { error } = await supabase.from("reviews").insert({
      seeker_id: rvSeeker,
      author_id: user.id,
      author_name: myName || "مستخدم قهوتي",
      author_type: "owner",
      rating: Math.round(vals.reduce((a, b) => a + b, 0) / vals.length),
      ...crit,
      comment: rvComment.trim(),
    });
    if (error?.message.includes("review_too_early")) return setRvMsg(reviewWaitMessage(error.details ? new Date(error.details) : null));
    if (error) return setRvMsg(error.code === "23505" ? "سبق ليك قيّمتي هاد الكفاءة." : error.message.includes("same_person") ? "ما يمكنش تقيّم حساب عندو نفس رقم الهاتف ديالك." : "ما يمكنش — التقييم كيتقبل غير من بعد خدمة مقبولة.");
    setRvMsg("تم نشر التقييم ✓");
    setRvComment("");
    const { data } = await supabase.from("reviews").select(REVIEW_SELECT).eq("public_seekers.city", city).order("created_at", { ascending: false });
    setReviews((data ?? []) as unknown as Review[]);
  }

  const reviewWaiting = rvSeeker !== "" && isReviewWaiting(acceptedAt[rvSeeker], Date.now());
  const filteredSeekers = seekers.filter((seeker) => matchesMachine(seeker.skills, seeker.profession, machineGroup, machineBrand));
  const tabs: [typeof tab, string, number | string][] = [
    ["seekers", "الكفاءات", seekers.length],
    ["jobs", "الوظائف", jobsCount],
    ["reviews", "التقييمات", reviews.length],
  ];

  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <Link to="/" translate="no" className="notranslate text-2xl font-black text-primary">قهوتي</Link>
        <Link to="/account" className="rounded-full border px-4 py-1.5 text-sm font-bold">حسابي</Link>
      </header>

      <section className="bg-primary py-12 text-primary-foreground">
        <div className="mx-auto max-w-6xl px-5">
          <p className="text-sm opacity-80"><Link to="/" className="underline">الرئيسية</Link> › {city}</p>
          <h1 className="mt-2 text-4xl font-black md:text-5xl">📍 {city}</h1>
          <p className="mt-3 max-w-xl opacity-90">كل كفاءات ووظائف المقاهي والمطاعم في {city} — في مكان واحد.</p>
          <div className="mt-5 flex gap-6 text-sm font-bold">
            <span>{seekers.length} كفاءة</span>
            <span>{jobsCount} وظيفة</span>
            <span>{reviews.length} تقييم</span>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-5 pt-6">
        <div className="flex gap-2 border-b">
          {tabs.map(([k, label, n]) => (
            <button key={k} onClick={() => setTab(k)}
              className={`rounded-t-xl px-5 py-3 font-black ${tab === k ? "border-b-2 border-primary text-primary" : "text-muted-foreground"}`}>
              {label} ({n})
            </button>
          ))}
        </div>
      </div>

      <main className="mx-auto max-w-6xl px-5 py-8 pb-16">
        {tab === "seekers" && <div className="mb-5 flex flex-wrap gap-3"><MachineFilter group={machineGroup} brand={machineBrand} onChange={(group, brand) => { setMachineGroup(group); setMachineBrand(brand); }} /></div>}
        {tab === "seekers" && (
          filteredSeekers.length === 0 ? (
            <p className="rounded-2xl border p-10 text-center text-muted-foreground">لا توجد كفاءات مطابقة في {city} حالياً.</p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredSeekers.map((s) => (
                <div key={s.id} className="rounded-2xl border bg-card p-5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-black">{s.full_name ?? "بدون اسم"}</div>
                    {s.is_available && <span className="rounded-full bg-primary px-3 py-1 text-xs font-bold text-primary-foreground">🟢 متاح الآن</span>}
                  </div>
                  <div className="mt-1 text-sm text-muted-foreground">{s.profession ?? "مهنة غير محددة"}</div>
                  <div className="mt-3 flex flex-wrap gap-2 text-xs font-bold">
                    {s.experience_years != null && <span className="rounded-full bg-accent/20 px-3 py-1">خبرة {s.experience_years} سنة</span>}
                    {keepProfessionSkills(s.skills ?? [], s.profession).filter((sk) => !isMachineSkill(sk)).map((sk) => <span key={sk} className="rounded-full bg-secondary px-3 py-1">{sk}</span>)}
                  </div>
                  {isTechnician(s.profession) && <MachineSkillsSummary skills={s.skills} />}
                  {isCoffeeDistributor(s.profession) && <DistributorProfileSummary profile={s} profileId={s.id} />}
                  {isCoffeeDistributor(s.profession) && <QuoteRequestButton distributor={s} />}
                  <SeekerContact seeker={s} className="mt-4 block rounded-full bg-primary px-4 py-2 text-center text-sm font-bold text-primary-foreground" />
                </div>
              ))}
            </div>
          )
        )}

        {tab === "jobs" && (
          jobsQuery.isLoading ? <p>...</p> : jobsQuery.isError && jobs.length === 0 ? <p role="alert">تعذّر تحميل الفرص، عاود المحاولة بعد قليل.</p> : jobs.length === 0 ? (
            <p className="rounded-2xl border p-10 text-center text-muted-foreground">لا توجد وظائف منشورة في {city} بعد.</p>
          ) : (
            <div className="space-y-4">
              {jobs.map((j) => (
                <div key={j.id} className="rounded-2xl border bg-card p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h2 className="text-xl font-black">{j.title}</h2>
                      <p className="text-sm text-muted-foreground">{j.business_name}</p>
                    </div>
                    <span className="rounded-full bg-accent/30 px-3 py-1 text-xs font-bold">{j.role} · {j.schedule}</span>
                  </div>
                  {j.description && <p className="mt-3 text-sm">{j.description}</p>}
                  {j.salary && <p className="mt-2 text-sm font-bold">💰 {j.salary}</p>}
                  {j.phone && (
                    <a href={whatsappUrl(j.phone, `سلام، شفت إعلان "${j.title}" في منصة قهوتي وبغيت نقدم ترشيحي.`)}
                      target="_blank" rel="noopener noreferrer"
                      className="mt-3 inline-block rounded-full bg-primary px-4 py-1.5 text-sm font-bold text-primary-foreground">
                      تواصل عبر واتساب
                    </a>
                  )}
                </div>
              ))}
            </div>
          )
        )}

        {tab === "reviews" && (
          <div className="space-y-6">
            {myAccountType === "owner" && (eligible.some((id) => seekers.some((s) => s.id === id)) ? (
              <form onSubmit={submitReview} className="rounded-2xl border bg-card p-5">
                <h2 className="font-black">أضف تقييم موثّق 👇</h2>
                <p className="mt-1 text-xs text-muted-foreground">تقييم واحد لكل كفاءة، و24 ساعة من بعد ما تقبل الطلب ديالك.</p>
                <select value={rvSeeker} onChange={(e) => setRvSeeker(e.target.value)} className="mt-3 w-full rounded-xl border bg-card px-4 py-3">
                  {seekers.filter((s) => eligible.includes(s.id)).map((s) => <option key={s.id} value={s.id}>{s.full_name ?? "بدون اسم"}</option>)}
                </select>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {criteria.map(([k, label]) => (
                    <label key={k} className="flex items-center justify-between gap-2 rounded-xl border px-4 py-2 text-sm font-bold">
                      {label}
                      <select value={crit[k]} onChange={(e) => setCrit({ ...crit, [k]: Number(e.target.value) })} className="bg-card text-accent">
                        {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{"★".repeat(n)}</option>)}
                      </select>
                    </label>
                  ))}
                </div>
                <textarea value={rvComment} onChange={(e) => setRvComment(e.target.value)} maxLength={500} placeholder="شنو رأيك فالخدمة؟" rows={3}
                  className="mt-3 w-full rounded-xl border bg-card px-4 py-3" />
                {reviewWaiting && <p data-testid="review-wait" className="mt-3 rounded-xl border bg-secondary/60 px-4 py-3 text-sm font-bold">{reviewWaitMessage(reviewOpensAt(acceptedAt[rvSeeker]))}</p>}
                <button disabled={reviewWaiting} className="mt-3 rounded-full bg-primary px-6 py-2 font-bold text-primary-foreground disabled:opacity-50">نشر التقييم</button>
                {rvMsg && <span className="ms-3 text-sm">{rvMsg}</span>}
              </form>
            ) : (
              <p className="rounded-2xl border bg-secondary/60 p-4 text-sm">🔒 التقييم كيتفتح ليك ملي كفاءة من {city} تقبل طلب العمل ديالك.</p>
            ))}
            {reviews.length === 0 ? (
              <p className="rounded-2xl border p-10 text-center text-muted-foreground">لا توجد تقييمات بعد في {city}.</p>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {reviews.map((r) => (
                  <div key={r.id} className="rounded-2xl border bg-card p-5">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="font-black">{r.author_name}</span>
                        {r.author_type === "owner" && (
                          <span className="ms-2 rounded-full bg-primary/15 px-2 py-0.5 text-xs font-bold text-primary">✅ تقييم موثّق</span>
                        )}
                      </div>
                      <span className="text-accent">{"★".repeat(r.rating)}<span className="opacity-30">{"★".repeat(5 - r.rating)}</span></span>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">عن {r.public_seekers?.full_name ?? "كفاءة"}{r.public_seekers?.profession ? ` · ${r.public_seekers.profession}` : ""}</p>
                    {r.quality != null && (
                      <div className="mt-2 grid grid-cols-2 gap-1 text-xs">
                        {criteria.map(([k, label]) => <span key={k}>{label}: <b className="text-accent">{r[k]}/5</b></span>)}
                      </div>
                    )}
                    {r.comment && <p className="mt-2 text-sm">{r.comment}</p>}
                    {r.reply && <p className="mt-2 rounded-xl bg-muted p-3 text-sm"><b>رد الكفاءة:</b> {r.reply}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
