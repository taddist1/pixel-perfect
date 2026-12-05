import { useState } from "react";
import { KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";

export function ChangePassword() {
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [done, setDone] = useState(false);

  function clear() {
    setCurrent("");
    setPassword("");
    setConfirmation("");
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setMessage("");
    if (!current) return setMessage("دخل كلمة السر الحالية.");
    if (password.length < 8) return setMessage("كلمة السر الجديدة خاصها تكون 8 حروف أو أكثر.");
    if (password !== confirmation) return setMessage("كلمتا السر غير متطابقتين.");
    if (password === current) return setMessage("اختار كلمة سر مختلفة عن الحالية.");
    setBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ password, current_password: current });
      if (error) {
        setMessage(error.code === "invalid_credentials" || /current password|incorrect password/i.test(error.message)
          ? "كلمة السر الحالية غير صحيحة. عاود المحاولة."
          : /weak|pwned/i.test(error.message)
            ? "اختار كلمة سر أقوى وغير مستعملة سابقاً."
            : "تعذّر تغيير كلمة السر. تحقق من كلمة السر الحالية وعاود المحاولة.");
      } else {
        clear();
        setDone(true);
      }
    } catch {
      setMessage("تعذّر الاتصال، عاود المحاولة.");
    } finally {
      setBusy(false);
    }
  }

  return <Dialog open={open} onOpenChange={(value) => {
    if (busy) return;
    setOpen(value);
    clear();
    setMessage("");
    setDone(false);
  }}>
    <DialogTrigger asChild>
      <Button variant="outline" className="mt-4 gap-2"><KeyRound className="size-4" />تغيير كلمة السر</Button>
    </DialogTrigger>
    <DialogContent dir="rtl" className="max-h-[90dvh] w-[calc(100%-2rem)] overflow-y-auto rounded-lg sm:max-w-md">
      <DialogTitle className="pr-8 text-right">تغيير كلمة السر</DialogTitle>
      <DialogDescription className="text-right">كلمة السر ديال حسابك</DialogDescription>
      {done ? <>
        <p role="status" className="text-primary">تم تغيير كلمة السر بنجاح ✓</p>
        <Button onClick={() => setOpen(false)}>إغلاق</Button>
      </> : <form onSubmit={submit} className="space-y-4">
        <label className="block text-sm font-bold" htmlFor="current-password">كلمة السر الحالية</label>
        <input id="current-password" type="password" dir="ltr" autoComplete="current-password" required disabled={busy} value={current} onChange={(e) => setCurrent(e.target.value)} className="w-full rounded-lg border bg-card px-4 py-3" />
        <label className="block text-sm font-bold" htmlFor="new-password">كلمة السر الجديدة</label>
        <input id="new-password" type="password" dir="ltr" autoComplete="new-password" minLength={8} required disabled={busy} value={password} onChange={(e) => setPassword(e.target.value)} className="w-full rounded-lg border bg-card px-4 py-3" />
        <label className="block text-sm font-bold" htmlFor="confirm-password">تأكيد كلمة السر الجديدة</label>
        <input id="confirm-password" type="password" dir="ltr" autoComplete="new-password" minLength={8} required disabled={busy} value={confirmation} onChange={(e) => setConfirmation(e.target.value)} className="w-full rounded-lg border bg-card px-4 py-3" />
        {message && <p role="alert" className="text-sm text-destructive">{message}</p>}
        <Button type="submit" disabled={busy} className="w-full">{busy ? "جاري الحفظ…" : "حفظ كلمة السر الجديدة"}</Button>
      </form>}
    </DialogContent>
  </Dialog>;
}