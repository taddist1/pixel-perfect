import { useState } from "react";

export function SeekerAvatar({ name, url }: { name: string | null; url?: string }) {
  const [failedUrl, setFailedUrl] = useState<string>();
  return url && failedUrl !== url ? (
    <img src={url} alt={name ?? ""} loading="lazy" onError={() => setFailedUrl(url)}
      className="h-12 w-12 shrink-0 rounded-full object-cover" />
  ) : (
    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-accent/30 text-xl font-black text-primary">
      {(name ?? "؟").trim().charAt(0)}
    </div>
  );
}