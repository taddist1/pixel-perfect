import { ShieldCheck, Store, User } from "lucide-react";
import { sellerLabels, type SellerType } from "@/lib/souk";

const styles: Record<SellerType, string> = {
  technician: "text-primary",
  owner: "text-owner-badge",
  user: "text-muted-foreground",
};
const icons = { technician: ShieldCheck, owner: Store, user: User };

/** The badge reflects the seller's account type, which sellers cannot choose. */
export function SellerBadge({ type, className = "" }: { type: SellerType; className?: string }) {
  const Icon = icons[type];
  return (
    <span className={`inline-flex items-center gap-1 text-sm font-bold ${styles[type]} ${className}`}>
      <Icon aria-hidden="true" className="size-4 shrink-0" />{sellerLabels[type]}
    </span>
  );
}
