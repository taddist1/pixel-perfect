import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import { MemberBell } from "@/components/JobAlerts";

/** Green store header with the red band from the brand colours. */
export function SoukHeader({ back, title, children }: { back?: "/souk" | "/"; title?: string; children?: ReactNode }) {
  return (
    <header className="border-b-4 border-accent bg-primary text-primary-foreground">
      <div className="mx-auto max-w-3xl px-4 py-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2">
            {back && <Link to={back} aria-label="رجوع" className="grid size-9 shrink-0 place-items-center rounded-full bg-primary-foreground/15"><ChevronRight aria-hidden="true" /></Link>}
            {title ? <h1 className="truncate text-xl font-black">{title}</h1>
              : <Link to="/" translate="no" className="notranslate text-2xl font-black">قهوتي</Link>}
          </div>
          <div className="flex shrink-0 items-center gap-3 text-foreground">
            <MemberBell />
            {title && <Link to="/" translate="no" className="notranslate text-lg font-black text-primary-foreground">قهوتي</Link>}
          </div>
        </div>
        {children}
      </div>
    </header>
  );
}
