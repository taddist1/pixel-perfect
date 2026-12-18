import { Link, useRouter } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { openJobsQueryOptions } from "@/lib/jobs-query";
import { readLocalPreference, writeLocalPreference } from "@/lib/browser-storage";

const CITY_KEY = "qahwati_city";
const SEEN_KEY = "qahwati_jobs_seen_at";

export function rememberCity(city: string) {
  writeLocalPreference(CITY_KEY, city);
}

export function markJobsSeen() {
  writeLocalPreference(SEEN_KEY, new Date().toISOString());
}

/** User's city: profile city when signed in, otherwise the last city picked on the site. */
export function useUserCity() {
  const [city, setCity] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    const fallback = readLocalPreference(CITY_KEY);
    supabase.auth.getUser().then(async ({ data }) => {
      let c = fallback;
      if (data.user) {
        const { data: p } = await supabase.from("profiles").select("city").eq("id", data.user.id).maybeSingle();
        if (p?.city) c = p.city;
      }
      if (active) setCity(c);
    });
    return () => { active = false; };
  }, []);
  return city;
}

/** Bell showing how many new jobs were posted in the user's city since their last visit. */
export function JobAlertsBell() {
  const [uid, setUid] = useState<string | null | undefined>(undefined);
  useEffect(() => { supabase.auth.getUser().then(({ data }) => setUid(data.user?.id ?? null)); }, []);
  if (uid === undefined) return null;
  return uid ? <AccountBell userId={uid} /> : <GuestBell />;
}

/** Member notices bell for pages outside the jobs list: signed-in members only, nothing for guests. */
export function MemberBell({ userId }: { userId?: string }) {
  const [uid, setUid] = useState<string | null>(userId ?? null);
  useEffect(() => {
    if (userId) return setUid(userId);
    supabase.auth.getSession().then(({ data }) => setUid(data.session?.user.id ?? null));
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setUid(session?.user.id ?? null));
    return () => data.subscription.unsubscribe();
  }, [userId]);
  return uid ? <AccountBell userId={uid} /> : null;
}

function GuestBell() {
  const city = useUserCity();
  const [seenAt, setSeenAt] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    setSeenAt(readLocalPreference(SEEN_KEY) ?? new Date(Date.now() - 7 * 864e5).toISOString());
  }, []);

  const { data: result, isLoading, isError } = useQuery({
    ...openJobsQueryOptions(city ?? "", { since: seenAt ?? "", limit: 10 }),
    enabled: !!city && !!seenAt,
  });
  const data = result?.jobs ?? [];

  if (!city) return null;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
      <Button variant="outline" aria-label="الإشعارات" className="relative rounded-full px-3 py-1.5 text-sm font-bold">
        🔔
        {(result?.count ?? 0) > 0 && (
          <span className="absolute -top-1 -left-1 rounded-full bg-accent px-1.5 text-xs text-accent-foreground">{result?.count}</span>
        )}
      </Button>
      </PopoverTrigger>
        <PopoverContent align="end" sideOffset={8} collisionPadding={12} dir="rtl" className="w-72 max-w-[calc(100vw-24px)] max-h-[var(--radix-popover-content-available-height)] overflow-y-auto break-words bg-card p-3 text-card-foreground">
          <p className="mb-2 text-sm font-black">وظائف جديدة فـ {city}</p>
          {isLoading || !seenAt ? <p>...</p> : isError && data.length === 0 ? <p role="alert">تعذّر تحميل الفرص، عاود المحاولة بعد قليل.</p> : data.length === 0 ? (
            <p className="text-sm text-muted-foreground">ما كاين حتى وظيفة جديدة من آخر زيارة.</p>
          ) : (
            <ul className="space-y-2">
              {data.map((j) => (
                <li key={j.id} className="rounded-xl bg-muted p-2 text-sm">
                  <div className="font-bold">{j.title}</div>
                  <div className="text-xs text-muted-foreground">{j.business_name}</div>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-3 flex justify-between text-sm font-bold">
            <Link to="/new-this-week" className="text-primary underline">جديد هاد الأسبوع</Link>
            <Button variant="ghost" size="sm" onClick={() => { markJobsSeen(); setSeenAt(new Date().toISOString()); setOpen(false); }} className="text-muted-foreground">تمت القراءة</Button>
          </div>
        </PopoverContent>
    </Popover>
  );
}

function AccountBell({ userId }: { userId: string }) {
  const [open, setOpen] = useState(false);
  const { data = [], refetch } = useQuery({
    queryKey: ["notifications", userId],
    refetchInterval: 60_000,
    queryFn: async () => (await supabase.from("notifications").select("id,title,body,url,read_at,created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(15)).data ?? [],
  });
  const unread = data.filter((n) => !n.read_at).length;
  const router = useRouter();
  /** Pressing one notice marks only that notice as read, then opens its link. */
  async function openNotice(e: React.MouseEvent, n: { id: string; url: string; read_at: string | null }) {
    e.preventDefault();
    if (!n.read_at) {
      try { await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", n.id).eq("user_id", userId); } catch { /* opening the link matters more */ }
      void refetch();
    }
    setOpen(false);
    if (n.url.startsWith("/") && !n.url.startsWith("//")) router.history.push(n.url);
    else window.location.assign(n.url);
  }
  async function readAll() {
    await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", userId).is("read_at", null);
    refetch(); setOpen(false);
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
      <Button variant="outline" aria-label="الإشعارات" className="relative rounded-full px-3 py-1.5 text-sm font-bold">
        🔔{unread > 0 && <span className="absolute -top-1 -left-1 rounded-full bg-accent px-1.5 text-xs text-accent-foreground">{unread}</span>}
      </Button>
      </PopoverTrigger>
        <PopoverContent align="end" sideOffset={8} collisionPadding={12} dir="rtl" className="w-72 max-w-[calc(100vw-24px)] max-h-[var(--radix-popover-content-available-height)] overflow-y-auto break-words bg-card p-3 text-card-foreground">
          <p className="mb-2 text-sm font-black">إشعاراتي</p>
          {data.length === 0 ? <p className="text-sm text-muted-foreground">ما كاين حتى إشعار.</p> : (
            <ul className="max-h-80 space-y-2 overflow-auto">
              {data.map((n) => (
                <li key={n.id}><a href={n.url} onClick={(e) => void openNotice(e, n)} className={`block rounded-xl p-2 text-sm ${n.read_at ? "bg-muted/50" : "bg-muted font-bold"}`}>
                  <div>{n.title}</div><div className="text-xs font-normal text-muted-foreground">{n.body}</div>
                </a></li>
              ))}
            </ul>
          )}
          <div className="mt-3 flex justify-between text-sm font-bold">
            <Link to="/account" className="text-primary underline">📱 إشعارات الهاتف</Link>
            <Button variant="ghost" size="sm" onClick={readAll} className="text-muted-foreground">تمت القراءة</Button>
          </div>
        </PopoverContent>
    </Popover>
  );
}
