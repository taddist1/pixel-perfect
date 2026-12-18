import { useEffect, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { UserPlus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

export function FloatingSignupButton() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const [isGuest, setIsGuest] = useState(false);

  useEffect(() => {
    let active = true;

    supabase.auth.getUser().then(({ data }) => {
      if (active) setIsGuest(!data.user);
    });

    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) setIsGuest(!session?.user);
    });

    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  // On the homepage the hero already offers sign-up, so the button waits until the visitor scrolls past it.
  const [pastHero, setPastHero] = useState(false);
  useEffect(() => {
    const update = () => setPastHero(window.scrollY > 480);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  if (!isGuest || (pathname === "/" && !pastHero) || pathname === "/auth" || pathname === "/tech" || pathname.startsWith("/souk") || pathname === "/reset-password" || pathname.includes("lovable.oauth")) {
    return null;
  }

  return (
    <div className="pointer-events-none fixed left-4 bottom-[calc(11rem+env(safe-area-inset-bottom))] z-40 sm:bottom-24 sm:left-6">
      <Button
        asChild
        className="pointer-events-auto h-12 rounded-full bg-accent px-6 text-base font-black text-accent-foreground shadow-xl transition hover:-translate-y-0.5 hover:bg-accent/90"
      >
        <Link to="/auth" search={{ mode: "up" }} aria-label="إنشاء حساب مجاني في قهوتي">
          <UserPlus aria-hidden="true" />
          سجّل مجاناً
        </Link>
      </Button>
    </div>
  );
}
