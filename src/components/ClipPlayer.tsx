import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

function useClipSource(src: string, authenticated: boolean) {
  const [objectUrl, setObjectUrl] = useState("");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!authenticated || !src) return;
    let active = true;
    let created = "";
    setObjectUrl("");
    setFailed(false);
    void (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        const token = data.session?.access_token;
        if (!token) throw new Error("Sign in required");
        const response = await fetch(src, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
        if (!response.ok) throw new Error("Preview unavailable");
        const blob = await response.blob();
        if (!active) return;
        created = URL.createObjectURL(blob);
        setObjectUrl(created);
      } catch {
        if (active) setFailed(true);
      }
    })();
    return () => {
      active = false;
      if (created) URL.revokeObjectURL(created);
    };
  }, [authenticated, src]);

  return { src: authenticated ? objectUrl : src, loading: authenticated && !objectUrl && !failed, failed };
}

/** Plays a list of short clips back to back as one video; replay restarts from part 1. */
export function ClipPlayer({ urls, autoPlay = false, fillFrame = false, authenticated = false }: { urls: string[]; autoPlay?: boolean; fillFrame?: boolean; authenticated?: boolean }) {
  const [i, setI] = useState(0);
  const [play, setPlay] = useState(autoPlay);
  const clip = useClipSource(urls[i] ?? "", authenticated);
  if (!urls.length) return null;
  return (
    <div className="space-y-1">
      <div className="relative overflow-hidden rounded-lg bg-muted">
        {clip.src ? <video
          key={i}
          src={clip.src}
          controls
          playsInline
          autoPlay={play}
          onPlay={() => setPlay(true)}
          onEnded={() => {
            if (i + 1 < urls.length) setI(i + 1);
            else { setPlay(false); setI(0); }
          }}
          className={`aspect-video w-full ${fillFrame ? "object-cover" : "object-contain"}`}
        /> : <div role="status" className="flex aspect-video w-full items-center justify-center px-4 text-center text-sm text-muted-foreground">
          {clip.failed ? "تعذّر تشغيل المعاينة. عاود المحاولة." : clip.loading ? "جاري تحضير المعاينة…" : ""}
        </div>}
        <div className="video-watermark pointer-events-none absolute right-3 top-3 select-none text-right" aria-hidden="true">
          <span translate="no" className="notranslate block text-lg font-black leading-6">قهوتي</span>
          <span dir="ltr" className="block text-[11px] font-bold tracking-wide">www.kahwaty.online</span>
        </div>
      </div>
      {urls.length > 1 && (
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span>الجزء {i + 1} من {urls.length}</span>
          {urls.map((_, n) => (
            <button key={n} type="button" onClick={() => { setPlay(true); setI(n); }}
              className={`rounded border px-2 py-0.5 ${n === i ? "border-primary text-primary" : "border-border"}`}>
              {n + 1}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
