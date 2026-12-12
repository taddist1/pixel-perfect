import { Checkbox } from "@/components/ui/checkbox";
import { machineGroups, machineSkill, toggleMachineSkill } from "@/lib/technician-skills";

export function MachineFilter({ group, brand, onChange }: { group: string; brand: string; onChange: (group: string, brand: string) => void }) {
  const brands = [...new Set(machineGroups.filter((item) => !group || item.id === group).flatMap((item) => [...item.brands]))];
  const input = "max-w-full rounded-lg border bg-card px-4 py-2 text-sm font-bold";
  return <>
    <select aria-label="نوع الآلة" value={group} onChange={(e) => onChange(e.target.value, "")} className={input}>
      <option value="">كل أنواع الآلات</option>
      {machineGroups.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
    </select>
    <select aria-label="ماركة الآلة" value={brand} onChange={(e) => onChange(group, e.target.value)} className={input}>
      <option value="">كل ماركات الآلات</option>
      {brands.map((item) => <option key={item} value={item}>{item}</option>)}
    </select>
  </>;
}

export function MachineSkillsSummary({ skills }: { skills: string[] | null }) {
  const selected = machineGroups.map((group) => ({ ...group, selected: group.brands.filter((brand) => (skills ?? []).includes(machineSkill(group.id, brand))) })).filter((group) => group.selected.length);
  if (!selected.length) return null;
  return <div className="mt-3 space-y-2 border-t pt-3 text-xs">
    <p className="font-bold">ماركات الصيانة · حسب تصريح التقني</p>
    {selected.map((group) => <div key={group.id}><p className="mb-1 font-bold text-muted-foreground">{group.label}</p><div className="flex flex-wrap gap-1">{group.selected.map((brand) => <span key={brand} dir="ltr" translate="no" className="notranslate break-words rounded bg-secondary px-2 py-1">{brand}</span>)}</div></div>)}
  </div>;
}

export function TechnicianSkills({ skills, onChange }: { skills: string[]; onChange: (skills: string[]) => void }) {
  return <fieldset className="min-w-0 space-y-4 border-t pt-4">
    <legend className="px-1 text-lg font-black">مهارات تقني آلات القهوة</legend>
    {machineGroups.map((group) => <div key={group.id}>
      <h3 className="mb-2 font-bold">{group.label}</h3>
      <div className="grid gap-2 sm:grid-cols-2">
        {group.brands.map((brand) => {
          const value = machineSkill(group.id, brand);
          return <label key={brand} className="flex min-w-0 cursor-pointer items-center gap-3 rounded-lg border bg-background p-3 text-sm has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-primary/5">
            <Checkbox aria-label={`${group.label}: ${brand}`} checked={skills.includes(value)} onCheckedChange={(checked) => onChange(toggleMachineSkill(skills, value, checked === true))} />
            <span dir="ltr" translate="no" className="notranslate min-w-0 break-words">{brand}</span>
          </label>;
        })}
      </div>
    </div>)}
  </fieldset>;
}