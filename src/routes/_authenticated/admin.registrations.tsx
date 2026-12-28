import { createFileRoute, Link } from "@tanstack/react-router";
import { Fragment, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { BadgeCheck, Eye, EyeOff, Mail, MessageCircle, Pencil, Search } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { professions } from "@/lib/constants";
import { useCities } from "@/lib/use-cities";
import { profileFollowupUrl } from "@/lib/profile-followup";
import { awaitsVerification, duplicateRegistrations, matchesRegistration, missingRegistrationFields, registrationCounts, registrationFollowupEmailUrl, signupSourceCounts, type Registration } from "@/lib/registrations";
import { hideRegistration, listRegistrations, restoreRegistration, setRegistrationVerified, updateRegistration } from "@/lib/registrations.functions";
import { TechnicianSkills } from "@/components/TechnicianSkills";
import { isMachineSkill, isTechnician } from "@/lib/technician-skills";
import { TECHNICIAN_SOURCE } from "@/lib/technician-signup";
import { isKnownProfessionSkill, keepProfessionSkills, skillsForProfession } from "@/lib/profession-skills";

const T = "متابعة التسجيلات — قهوتي";
const D = "جميع المسجلين في المنصة، مع البحث وتعديل الملفات الناقصة.";
const registrationsKey = ["admin", "registrations"] as const;

export const Route = createFileRoute("/_authenticated/admin/registrations")({
  staticData: { sitemap: false },
  head: () => ({ meta: [
    { title: T }, { name: "description", content: D }, { name: "robots", content: "noindex" },
    { property: "og:title", content: T }, { property: "og:description", content: D },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: Registrations,
});

function Registrations() {
  const list = useServerFn(listRegistrations);
  const { data, error, isPending } = useQuery({ queryKey: registrationsKey, queryFn: () => list(), retry: false });
  const [query, setQuery] = useState("");
  const [onlyIncomplete, setOnlyIncomplete] = useState(false);
  const [accountType, setAccountType] = useState("all");
  const [source, setSource] = useState("all");
  const [editing, setEditing] = useState<string | null>(null);
  const [onlyHidden, setOnlyHidden] = useState(false);
  const [onlyAwaiting, setOnlyAwaiting] = useState(false);
  const all = data?.registrations ?? [];
  const visible = useMemo(() => all.filter((row) => !row.hidden), [all]);
  const hiddenCount = all.length - visible.length;
  const counts = useMemo(() => registrationCounts(all), [all]);
  const sources = useMemo(() => signupSourceCounts(visible, TECHNICIAN_SOURCE), [visible]);
  const duplicates = useMemo(() => duplicateRegistrations(all), [all]);
  const showingHidden = onlyHidden && hiddenCount > 0;
  const awaitingCount = useMemo(() => all.filter(awaitsVerification).length, [all]);
  const shown = all.filter((row) => row.hidden === showingHidden && matchesRegistration(row, query)
    && (accountType === "all" || (accountType === "unspecified" ? row.account_type === null : row.account_type === accountType))
    && (source === "all" || (source === "general" ? !row.signup_source : row.signup_source === source))
    && (!onlyIncomplete || missingRegistrationFields(row).length)
    && (!onlyAwaiting || awaitsVerification(row)));

  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5">
        <Link to="/" translate="no" className="notranslate text-2xl font-black text-primary">قهوتي</Link>
        <Link to="/account" className="rounded-full border px-4 py-1.5 text-sm font-bold">حسابي</Link>
      </header>
      <main className="mx-auto max-w-7xl px-5 pb-16">
        <h1 className="text-3xl font-black">متابعة التسجيلات</h1>
        <p className="mt-1 text-sm text-muted-foreground">جميع المسجلين، حتى اللي ملفاتهم باقية ناقصة.</p>
        {isPending && <p className="mt-10 text-center">جاري تحميل التسجيلات…</p>}
        {error && <p role="alert" className="mt-10 rounded-2xl border p-6 text-center">{error.message || "تعذر تحميل التسجيلات."}</p>}
        {data && (
          <>
            <dl className="mt-6 grid grid-cols-2 gap-y-5 border-y py-5 sm:grid-cols-3 lg:grid-cols-6">
              {[
                ["جميع الحسابات", counts.total], ["أصحاب المشاريع", counts.owners],
                ["الباحثون عن عمل", counts.seekers], ["نوع الحساب غير محدد", counts.unspecified],
                ["ملفات مكتملة", counts.complete], ["ملفات ناقصة", counts.incomplete],
              ].map(([label, value]) => (
                <div key={label} className="px-2 text-center">
                  <dt className="text-sm text-muted-foreground">{label}</dt>
                  <dd className={`mt-2 text-3xl font-black ${label === "ملفات ناقصة" ? "text-destructive" : "text-primary"}`}>{value}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-4 grid gap-3 sm:grid-cols-2" aria-label="مقارنة مصادر التسجيل">
              {([["صفحة التقنيين", sources.source], ["التسجيل العام", sources.general]] as const).map(([label, value]) => (
                <p key={label} className="rounded-xl border bg-card px-4 py-3 text-sm">
                  <span className="font-black">{label}:</span> {value.total} حساب · {value.ready} عامرين المهنة والمدينة
                </p>
              ))}
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <label className="relative min-w-56 flex-1">
                <span className="sr-only">البحث بالاسم أو الهاتف</span>
                <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground ltr:left-3 rtl:right-3" />
                <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="قلّب بالاسم أو رقم الهاتف"
                  className="w-full rounded-xl border bg-card py-3 ps-10 pe-4" />
              </label>
              <Select value={accountType} onValueChange={setAccountType}>
                <SelectTrigger aria-label="نوع الحساب" className="w-full sm:w-52"><SelectValue /></SelectTrigger>
                <SelectContent dir="rtl">
                  <SelectItem value="all">جميع أنواع الحسابات</SelectItem>
                  <SelectItem value="owner">أصحاب المشاريع</SelectItem>
                  <SelectItem value="seeker">الباحثون عن عمل</SelectItem>
                  <SelectItem value="unspecified">نوع الحساب غير محدد</SelectItem>
                </SelectContent>
              </Select>
              <Select value={source} onValueChange={setSource}>
                <SelectTrigger aria-label="مصدر التسجيل" className="w-full sm:w-52"><SelectValue /></SelectTrigger>
                <SelectContent dir="rtl">
                  <SelectItem value="all">جميع المصادر</SelectItem>
                  <SelectItem value={TECHNICIAN_SOURCE}>صفحة التقنيين</SelectItem>
                  <SelectItem value="general">التسجيل العام</SelectItem>
                </SelectContent>
              </Select>
              <label className="flex items-center gap-2 text-sm font-bold">
                <input type="checkbox" checked={onlyIncomplete} onChange={(e) => setOnlyIncomplete(e.target.checked)} className="h-4 w-4" />
                الملفات الناقصة فقط ({counts.incomplete})
              </label>
              <label className="flex items-center gap-2 text-sm font-bold">
                <input type="checkbox" checked={showingHidden} disabled={hiddenCount === 0} onChange={(e) => setOnlyHidden(e.target.checked)} className="h-4 w-4" />
                الحسابات المخفية ({hiddenCount})
              </label>
              <label className="flex items-center gap-2 text-sm font-bold">
                <input type="checkbox" checked={onlyAwaiting} onChange={(e) => setOnlyAwaiting(e.target.checked)} className="h-4 w-4" />
                كيتسناو الاعتماد ({awaitingCount})
              </label>
            </div>
            <p className="mt-3 text-sm text-muted-foreground">{shown.length} من {showingHidden ? hiddenCount : visible.length} {showingHidden ? "حساب مخفي" : "مسجل"}</p>
            <div className="mt-4 rounded-lg border bg-card">
              <Table aria-label="جميع الحسابات المسجلة" className="min-w-[1050px]">
                <TableHeader>
                  <TableRow>
                    {["#", "الاسم", "نوع الحساب", "رقم الهاتف", "البريد الإلكتروني", "المدينة", "المهنة", "المصدر", "تاريخ التسجيل", "حالة الملف", "الإجراءات"].map((label) => (
                      <TableHead key={label} className="whitespace-nowrap text-start font-bold">{label}</TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {shown.length === 0 && <TableRow><TableCell colSpan={11} className="p-8 text-center">ما لقينا حتى مسجل بهاد البحث.</TableCell></TableRow>}
                  {shown.map((row, index) => (
                    <RegistrationRow key={row.id} row={row} number={index + 1} duplicates={duplicates.get(row.id) ?? []} open={editing === row.id}
                      onToggle={() => setEditing(editing === row.id ? null : row.id)} onSaved={() => setEditing(null)} />
                  ))}
                </TableBody>
              </Table>
            </div>
          </>
        )}
      </main>
    </div>
  );
}

const accountLabel = (row: Registration) => row.full_name?.trim() || row.phone?.trim() || row.login_phone || row.email || "بدون اسم";

function HideAccount({ row }: { row: Registration }) {
  const queryClient = useQueryClient();
  const hide = useServerFn(hideRegistration);
  const restore = useServerFn(restoreRegistration);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const phone = row.phone?.trim() || row.login_phone;

  async function confirm(e: React.MouseEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    try {
      await (row.hidden ? restore : hide)({ data: { id: row.id } });
      await queryClient.invalidateQueries({ queryKey: registrationsKey });
      setOpen(false);
    } catch (error) {
      setMsg(error instanceof Error && error.message ? error.message : "ما نجحاتش العملية. عاود المحاولة.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={(next) => { setOpen(next); setMsg(""); }}>
      <AlertDialogTrigger asChild>
        {row.hidden
          ? <Button size="sm" variant="outline"><Eye aria-hidden="true" /> رجّع الحساب</Button>
          : <Button size="sm" variant="outline" className="border-destructive text-destructive hover:bg-destructive/10 hover:text-destructive"><EyeOff aria-hidden="true" /> إخفاء الحساب</Button>}
      </AlertDialogTrigger>
      <AlertDialogContent dir="rtl" className="max-h-[90vh] overflow-y-auto">
        <AlertDialogHeader className="text-start sm:text-start">
          <AlertDialogTitle>{row.hidden ? "ترجّع هاد الحساب؟" : "إخفاء هاد الحساب؟"}</AlertDialogTitle>
          <AlertDialogDescription>
            {row.hidden
              ? "الحساب وإعلاناتو فالسوق وعروض الخدمة ديالو غادي يرجعو يبانو فالمنصة."
              : "الحساب وإعلاناتو فالسوق وعروض الخدمة ديالو غادي يتخباو من المنصة. تقدر ترجعو من بعد."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 rounded-xl border bg-muted p-4 text-sm">
          <dt className="text-muted-foreground">الاسم</dt><dd className="break-words font-bold">{row.full_name?.trim() || "بدون اسم"}</dd>
          <dt className="text-muted-foreground">الهاتف</dt><dd>{phone ? <span dir="ltr">{phone}</span> : "—"}</dd>
          <dt className="text-muted-foreground">الإيميل</dt><dd className="break-all"><span dir="ltr">{row.email || "—"}</span></dd>
          <dt className="text-muted-foreground">تاريخ التسجيل</dt><dd>{new Date(row.created_at).toLocaleDateString("ar-MA")}</dd>
        </dl>
        {msg && <p role="alert" className="text-sm font-bold text-destructive">{msg}</p>}
        <AlertDialogFooter className="gap-2">
          <AlertDialogCancel disabled={busy}>إلغاء</AlertDialogCancel>
          <AlertDialogAction onClick={confirm} disabled={busy}
            className={row.hidden ? "" : "bg-destructive text-destructive-foreground hover:bg-destructive/90"}>
            {busy ? "لحظة…" : row.hidden ? "رجّع" : "إخفاء"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** Approval opens emergency calls and the coffee-products section to a technician or distributor. */
function VerifyAccount({ row }: { row: Registration }) {
  const queryClient = useQueryClient();
  const setVerified = useServerFn(setRegistrationVerified);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  async function toggle() {
    setBusy(true);
    setMsg("");
    try {
      await setVerified({ data: { id: row.id, verified: !row.verified } });
      await queryClient.invalidateQueries({ queryKey: registrationsKey });
    } catch (error) {
      setMsg(error instanceof Error && error.message ? error.message : "ما نجحاتش العملية. عاود المحاولة.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Button size="sm" variant={row.verified ? "outline" : "default"} disabled={busy} onClick={() => void toggle()}
        aria-label={`${row.verified ? "حيّد الاعتماد" : "اعتمد الحساب"} — ${row.full_name || "بدون اسم"}`}>
        <BadgeCheck aria-hidden="true" /> {busy ? "لحظة…" : row.verified ? "حيّد الاعتماد" : "اعتمد الحساب"}
      </Button>
      {msg && <p role="alert" className="text-xs font-bold text-destructive">{msg}</p>}
    </>
  );
}

function RegistrationRow({ row, number, duplicates, open, onToggle, onSaved }: { row: Registration; number: number; duplicates: Registration[]; open: boolean; onToggle: () => void; onSaved: () => void }) {
  const duplicateNames = duplicates.map((other) => `${accountLabel(other)}${other.hidden ? " (مخفي)" : ""}`).join("، ");
  const missing = missingRegistrationFields(row);
  const contactPhone = row.phone?.trim() || row.login_phone;
  const whatsapp = profileFollowupUrl({ ...row, phone: contactPhone, account_type: row.account_type });
  const email = registrationFollowupEmailUrl(row);
  const type = row.account_type === "owner" ? "صاحب مشروع" : row.account_type === "seeker" ? "باحث عن عمل" : "غير محدد";
  return (
    <Fragment>
      <TableRow data-state={open ? "selected" : undefined}>
        <TableCell className="text-muted-foreground">{number}</TableCell>
        <TableCell className="min-w-36 max-w-48 break-words font-bold">
          {row.full_name?.trim() || "بدون اسم"}
          {row.hidden && <span className="ms-2 inline-block rounded-full bg-muted px-2 py-0.5 text-xs font-bold text-muted-foreground">مخفي</span>}
          {row.verified && <span className="ms-2 inline-block rounded-full bg-primary/10 px-2 py-0.5 text-xs font-bold text-primary">معتمد ✓</span>}
          {awaitsVerification(row) && <span className="ms-2 inline-block rounded-full border px-2 py-0.5 text-xs font-bold">كيتسنى الاعتماد</span>}
          {duplicates.length > 0 && (
            <span title={`نفس الهاتف أو الإيميل مع: ${duplicateNames}`} aria-label={`مكرر؟ نفس الهاتف أو الإيميل مع: ${duplicateNames}`}
              className="ms-2 inline-block cursor-help rounded-full border border-destructive px-2 py-0.5 text-xs font-bold text-destructive">مكرر؟</span>
          )}
        </TableCell>
        <TableCell className="whitespace-nowrap">{type}</TableCell>
        <TableCell className="whitespace-nowrap">{contactPhone ? <span dir="ltr">{contactPhone}</span> : <span className="text-muted-foreground">بلا رقم هاتف</span>}</TableCell>
        <TableCell className="max-w-52 break-all"><span dir="ltr">{row.email || "—"}</span></TableCell>
        <TableCell className="min-w-24">{row.city || "—"}</TableCell>
        <TableCell className="min-w-28">{row.account_type === "seeker" ? row.profession || "—" : "—"}</TableCell>
        <TableCell className="whitespace-nowrap">{row.signup_source === TECHNICIAN_SOURCE ? "صفحة التقنيين" : "عام"}</TableCell>
        <TableCell className="whitespace-nowrap">{new Date(row.created_at).toLocaleDateString("ar-MA")}</TableCell>
        <TableCell className="min-w-48 max-w-64">
          <p className={`font-bold ${missing.length ? "text-destructive" : "text-primary"}`}>{missing.length ? "ملف ناقص" : "مكتمل ✓"}</p>
          {missing.length > 0 && <p className="mt-1 text-xs leading-5 text-destructive">{missing.join("، ")}</p>}
        </TableCell>
        <TableCell>
          <div className="flex flex-col items-start gap-2">
            <Button size="sm" onClick={onToggle} aria-expanded={open} aria-label={`${open ? "إغلاق" : "فتح الملف وتعديله"} — ${row.full_name || "بدون اسم"}`}>
              <Pencil aria-hidden="true" /> {open ? "إغلاق" : "فتح الملف وتعديله"}
            </Button>
            {whatsapp && <Button asChild size="sm" variant="outline">
              <a href={whatsapp} target="_blank" rel="noopener noreferrer" aria-label={`تواصل عبر واتساب مع ${row.full_name || "صاحب الملف"}`}><MessageCircle aria-hidden="true" /> واتساب</a>
            </Button>}
            {email && <Button asChild size="sm" variant="outline">
              <a href={email} aria-label={`طلب إكمال الملف بالإيميل — ${row.full_name || "صاحب الملف"}`}><Mail aria-hidden="true" /> إيميل لإكمال الملف</a>
            </Button>}
            {row.account_type === "seeker" && !row.hidden && <VerifyAccount row={row} />}
            <HideAccount row={row} />
          </div>
        </TableCell>
      </TableRow>
      {open && <TableRow><TableCell colSpan={11} className="p-4"><div className="max-w-3xl"><RegistrationEditor row={row} onSaved={onSaved} /></div></TableCell></TableRow>}
    </Fragment>
  );
}

function RegistrationEditor({ row, onSaved }: { row: Registration; onSaved: () => void }) {
  const cities = useCities();
  const queryClient = useQueryClient();
  const update = useServerFn(updateRegistration);
  const [form, setForm] = useState({
    full_name: row.full_name ?? "", city: row.city ?? "", phone: row.phone ?? row.login_phone ?? "",
    account_type: row.account_type, profession: row.profession ?? "",
    experience_years: row.experience_years, is_available: row.is_available, skills: row.skills,
  });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const input = "w-full rounded-xl border bg-background px-4 py-3";
  const cityOptions = form.city && !cities.includes(form.city) ? [form.city, ...cities] : cities;
  const professionOptions = form.profession && !professions.includes(form.profession) ? [form.profession, ...professions] : professions;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    try {
      await update({ data: { id: row.id, ...form, skills: keepProfessionSkills(form.skills, form.profession) } });
      await queryClient.invalidateQueries({ queryKey: registrationsKey });
      onSaved();
    } catch {
      setMsg("ما تحفظش التعديل. تأكد من المعلومات وعاود المحاولة.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="mt-4 space-y-3 border-t pt-4">
      <div className="grid grid-cols-2 gap-3">
        {(["owner", "seeker"] as const).map((t) => (
          <button type="button" key={t} onClick={() => setForm({ ...form, account_type: t })} aria-pressed={form.account_type === t}
            className={`rounded-xl border-2 p-3 font-bold ${form.account_type === t ? "border-primary bg-primary text-primary-foreground" : ""}`}>
            {t === "owner" ? "صاحب مشروع" : "أبحث عن عمل"}
          </button>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <input className={input} aria-label="الاسم الكامل" placeholder="الاسم الكامل" maxLength={100} value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
        <input className={input} dir="ltr" aria-label="رقم الهاتف" placeholder="06XXXXXXXX" maxLength={20} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        <select className={input} aria-label="المدينة" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })}>
          <option value="">اختر المدينة</option>{cityOptions.map((c) => <option key={c}>{c}</option>)}
        </select>
        {form.account_type === "seeker" && (
          <>
            <select className={input} aria-label="المهنة" value={form.profession} onChange={(e) => {
              const profession = e.target.value;
              setForm({ ...form, profession, skills: keepProfessionSkills(form.skills, profession) });
            }}>
              <option value="">المهنة</option>{professionOptions.map((c) => <option key={c}>{c}</option>)}
            </select>
            <input className={input} type="number" min={0} max={60} aria-label="سنوات الخبرة" placeholder="سنوات الخبرة" value={form.experience_years ?? ""}
              onChange={(e) => setForm({ ...form, experience_years: e.target.value ? Math.trunc(Number(e.target.value)) : null })} />
            <label className="flex items-center gap-2 rounded-xl border bg-background px-4 py-3 font-bold">
              <input type="checkbox" checked={form.is_available} onChange={(e) => setForm({ ...form, is_available: e.target.checked })} className="h-4 w-4" />
              متاح الآن
            </label>
          </>
        )}
      </div>
      {form.account_type === "seeker" && (
        <div>
          <p className="mb-2 text-sm font-bold">{form.profession ? `مهارات ${form.profession}` : "المهارات"}</p>
          {!form.profession && <p className="mb-2 text-sm text-muted-foreground">اختار المهنة أولاً باش تبان المهارات الخاصة بها.</p>}
          <div className="flex flex-wrap gap-2">
            {[...skillsForProfession(form.profession), ...form.skills.filter((s) => !isKnownProfessionSkill(s) && !isMachineSkill(s))].map((s) => {
              const on = form.skills.includes(s);
              return (
                <button type="button" key={s} aria-pressed={on}
                  onClick={() => setForm({ ...form, skills: on ? form.skills.filter((x) => x !== s) : [...form.skills, s] })}
                  className={`rounded-full border px-3 py-1 text-sm font-bold ${on ? "border-primary bg-primary text-primary-foreground" : "bg-background"}`}>
                  {s}
                </button>
              );
            })}
          </div>
        </div>
      )}
      {form.account_type === "seeker" && isTechnician(form.profession) && <TechnicianSkills skills={form.skills} onChange={(skills) => setForm({ ...form, skills })} />}
      <p className="text-xs text-muted-foreground">الصورة الشخصية كيبدلها صاحب الحساب بنفسو من صفحة حسابه.</p>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={busy}>{busy ? "جاري الحفظ…" : "حفظ التعديلات"}</Button>
        {msg && <span role="alert" className="text-sm text-destructive">{msg}</span>}
      </div>
    </form>
  );
}
