import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { SOUK_RULES } from "@/lib/souk";

function RulesList() {
  return <ul className="mt-2 list-inside list-disc space-y-1.5 text-sm">{SOUK_RULES.map((rule) => <li key={rule}>{rule}</li>)}</ul>;
}

/** The store rules box shown above the photos when adding or editing a listing. */
export function SoukRules() {
  return (
    <section aria-labelledby="souk-rules" className="rounded-2xl border border-accent/40 bg-card p-4">
      <h2 id="souk-rules" className="font-black">قواعد السوق</h2>
      <RulesList />
    </section>
  );
}

/** The same rules behind a link, for the store list. */
export function SoukRulesLink() {
  return (
    <Dialog>
      <DialogTrigger asChild><button type="button" className="font-bold text-primary underline">قواعد السوق</button></DialogTrigger>
      <DialogContent dir="rtl" className="max-w-[calc(100vw-2rem)] rounded-2xl sm:max-w-md">
        <DialogHeader className="text-start">
          <DialogTitle>قواعد السوق</DialogTitle>
          <DialogDescription>الإعلانات كتراجعها إدارة قهوتي</DialogDescription>
        </DialogHeader>
        <RulesList />
      </DialogContent>
    </Dialog>
  );
}
