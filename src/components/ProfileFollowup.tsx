import { MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { missingProfileFields, profileFollowupUrl } from "@/lib/profile-followup";

type Profile = Parameters<typeof profileFollowupUrl>[0];

export function ProfileFollowup({ profile }: { profile: Profile }) {
  const missing = missingProfileFields(profile);
  const url = profileFollowupUrl(profile);
  return (
    <div className="flex w-full flex-wrap items-center justify-between gap-3 border-t pt-3">
      <div className="min-w-0 flex-1 text-sm">
        <p className={missing.length ? "text-muted-foreground" : "text-primary"}>
          {missing.length ? `معلومات ناقصة: ${missing.join("، ")}` : "الملف مكتمل"}
        </p>
        {profile.phone && <p className="mt-1 text-muted-foreground"><span dir="ltr">{profile.phone}</span></p>}
      </div>
      {url ? (
        <Button asChild size="sm">
          <a href={url} target="_blank" rel="noopener noreferrer" aria-label={`تواصل عبر واتساب مع ${profile.full_name || "صاحب الملف"}`}>
            <MessageCircle aria-hidden="true" /> تواصل عبر واتساب
          </a>
        </Button>
      ) : <span className="text-xs text-muted-foreground">{profile.phone ? "رقم الهاتف غير صالح لفتح واتساب" : "ما كاينش رقم هاتف للتواصل عبر واتساب"}</span>}
    </div>
  );
}