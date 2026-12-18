import { conditionLabels, warrantyLabels, type SoukCondition, type WarrantyMonths } from "@/lib/souk";

const conditionStyles: Record<SoukCondition, string> = {
  like_new: "bg-secondary text-primary",
  good: "bg-owner-badge/15 text-owner-badge",
  needs_repair: "bg-accent/15 text-accent",
};

export function ListingBadges({ condition, warranty, long = false }: { condition: SoukCondition; warranty: WarrantyMonths | null; long?: boolean }) {
  return (
    <div className="flex flex-wrap gap-1.5 text-xs font-bold">
      <span className={`rounded-full px-2.5 py-1 ${conditionStyles[condition]}`}>{conditionLabels[condition]}</span>
      {warranty && <span className="rounded-full bg-info/10 px-2.5 py-1 text-info">ضمانة {warrantyLabels[warranty]}{long ? " من البائع" : ""}</span>}
    </div>
  );
}
