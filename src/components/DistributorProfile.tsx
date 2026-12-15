import { ProductPhotos } from "@/components/QuoteRequest";
import { distributorFields, type DistributorProfile } from "@/lib/distributor-profile";

export function DistributorProfileFields({ value, onChange }: {
  value: DistributorProfile;
  onChange: (key: keyof DistributorProfile, value: string) => void;
}) {
  return (
    <fieldset className="min-w-0 space-y-4 border-t pt-4">
      <legend className="px-1 font-black">عرض توزيع القهوة</legend>
      {distributorFields.map(({ key, label, placeholder }) => (
        <label key={key} className="block space-y-2 text-sm font-bold">
          <span>{label} <span className="font-normal text-muted-foreground">(اختياري)</span></span>
          {key === "company_name" ? (
            <input className="w-full min-w-0 rounded-lg border bg-background px-3 py-2 font-normal" value={value[key] ?? ""} placeholder={placeholder} onChange={(e) => onChange(key, e.target.value)} />
          ) : (
            <textarea className="w-full min-w-0 rounded-lg border bg-background px-3 py-2 font-normal" rows={key === "order_terms" ? 4 : 3} value={value[key] ?? ""} placeholder={placeholder} onChange={(e) => onChange(key, e.target.value)} />
          )}
        </label>
      ))}
    </fieldset>
  );
}

export function DistributorProfileSummary({ profile, profileId }: { profile: DistributorProfile; profileId?: string }) {
  return (
    <>
    <dl className="mt-4 min-w-0 space-y-3 border-t pt-3 text-sm">
      {distributorFields.map(({ key, label }) => (
        <div key={key}>
          <dt className="font-bold text-primary">{label}</dt>
          <dd className="mt-1 whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{profile[key]?.trim() || "غير محدد"}</dd>
        </div>
      ))}
    </dl>
    <ProductPhotos profileId={profileId} photos={profile.product_photos} />
    </>
  );
}