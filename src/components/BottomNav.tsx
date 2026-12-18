import { Link, useRouterState } from "@tanstack/react-router";
import { Home, Store, User, Users } from "lucide-react";

const items = [
  { to: "/", label: "الرئيسية", icon: Home },
  { to: "/seekers", label: "الكفاءات", icon: Users },
  { to: "/souk", label: "المتجر", icon: Store },
  { to: "/account", label: "حسابي", icon: User },
] as const;

/** Pages with their own bottom action (listing detail, forms, sign-up) do not show the bar. */
export function showsBottomNav(pathname: string) {
  const path = pathname.replace(/\/+$/, "") || "/";
  return path === "/" || path === "/seekers" || path === "/jobs" || path === "/souk" || path === "/account" || path.startsWith("/souk/seller/");
}

export function BottomNav() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  if (!showsBottomNav(pathname)) return null;
  const current = pathname.replace(/\/+$/, "") || "/";
  return (
    <nav aria-label="التنقل السريع" className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] sm:hidden">
      <ul className="grid grid-cols-4">
        {items.map(({ to, label, icon: Icon }) => {
          const active = to === "/souk" ? current.startsWith("/souk") : current === to;
          return (
            <li key={to}>
              <Link to={to} aria-current={active ? "page" : undefined} className={`flex h-16 flex-col items-center justify-center gap-1 text-xs font-bold ${active ? "text-primary" : "text-muted-foreground"}`}>
                <Icon aria-hidden="true" className="size-5" />{label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
