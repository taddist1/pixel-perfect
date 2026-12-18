import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { closeGuestServiceCall, getGuestServiceCall } from "@/lib/emergency.functions";
import { trackTokenSchema } from "@/lib/emergency";
import { whatsappUrl } from "@/lib/whatsapp";

const T = "تتبّع الطلب العاجل — قهوتي";

export const Route = createFileRoute("/emergency_/track/$token")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: T }, { name: "description", content: "صفحة خاصة لتتبّع الطلب العاجل ديالك." },
      { name: "robots", content: "noindex, nofollow" }, { name: "referrer", content: "no-referrer" },
    ],
  }),
  component: TrackCall,
});

function TrackCall() {
  const { token } = Route.useParams();
  const valid = trackTokenSchema.safeParse(token).success;
  const read = useServerFn(getGuestServiceCall);
  const close = useServerFn(closeGuestServiceCall);
  const queryClient = useQueryClient();
  const queryKey = ["emergency-track", token];
  const query = useQuery({
    queryKey, enabled: valid, refetchInterval: 20000,
    queryFn: async () => (await read({ data: { token } })).call,
  });
  const closing = useMutation({
    mutationFn: () => close({ data: { token } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
  });
  const call = query.data;

  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-2xl items-center justify-between px-5 py-5">
        <Link to="/" translate="no" className="notranslate text-2xl font-black text-primary">قهوتي</Link>
        <Link to="/emergency" className="rounded-full border px-4 py-1.5 text-sm font-bold">طلب جديد</Link>
      </header>
      <main className="mx-auto max-w-2xl space-y-4 px-5 pb-16">
        <h1 className="text-2xl font-black">🚨 الطلب العاجل ديالك</h1>
        {valid && query.isPending && <p role="status" className="text-sm text-muted-foreground">جاري التحميل…</p>}
        {valid && query.isError && <p role="alert" className="rounded-2xl border p-5 text-sm">تعذر تحميل الطلب. تأكد من الأنترنت؛ الصفحة غادي تعاود بوحدها.</p>}
        {(!valid || call === null) && <p className="rounded-2xl border p-5">هاد الرابط ما صالحش. <Link to="/emergency" className="font-bold text-primary underline">صيفط طلب جديد</Link></p>}
        {call && (
          <div className="rounded-2xl border bg-card p-5">
            <p className="font-bold">{call.description}</p>
            <p className="mt-1 text-xs text-muted-foreground">{call.city} · {new Date(call.created_at).toLocaleString("ar-MA")}</p>
            {call.status === "open" && <p className="mt-4">⏳ كنتسناو تقني يقبل… خلّي هاد الصفحة مفتوحة.</p>}
            {call.status === "taken" && call.technician && (
              <div className="mt-4 space-y-3">
                <p>✅ قبلو: <b>{call.technician.name || "تقني"}</b></p>
                {call.technician.phone && (
                  <a href={whatsappUrl(call.technician.phone, "سلام، أنا صاحب الطلب العاجل فقهوتي.")} target="_blank" rel="noopener noreferrer" className="block rounded-full bg-primary px-5 py-3 text-center text-lg font-black text-primary-foreground">تواصل مع التقني فالواتساب</a>
                )}
              </div>
            )}
            {call.status === "closed" ? <p className="mt-4 font-bold">مسدود</p> : (
              <button type="button" disabled={closing.isPending} onClick={() => closing.mutate()} className="mt-4 text-sm underline disabled:opacity-60">سدّ الطلب</button>
            )}
            {closing.isError && <p role="alert" className="mt-2 text-sm text-destructive">تعذر سدّ الطلب. عاود المحاولة.</p>}
          </div>
        )}
      </main>
    </div>
  );
}
