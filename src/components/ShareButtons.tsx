import { useRouterState } from "@tanstack/react-router";
import { siteUrl } from "@/lib/site";

/** Shares the given absolute URL, or the current page on the public site (correct during server rendering too). */
export function ShareButtons({ text, url }: { text: string; url?: string | undefined }) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const shareUrl = url ?? siteUrl(pathname);
  const wa = `https://wa.me/?text=${encodeURIComponent(`${text} ${shareUrl}`)}`;
  const fb = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`;
  return (
    <div className="flex flex-wrap gap-2">
      <a href={wa} target="_blank" rel="noopener noreferrer" className="rounded-full bg-primary px-4 py-1.5 text-sm font-bold text-primary-foreground">شارك على واتساب</a>
      <a href={fb} target="_blank" rel="noopener noreferrer" className="rounded-full border border-border px-4 py-1.5 text-sm font-bold">شارك على فيسبوك</a>
    </div>
  );
}
