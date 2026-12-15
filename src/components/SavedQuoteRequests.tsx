import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { whatsappUrl } from "@/lib/whatsapp";

export function SavedQuoteRequests({ userId }: { userId: string }) {
  const [page, setPage] = useState(0);
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ["whatsapp-quotes", userId, page],
    queryFn: async () => {
      const { data, error } = await supabase.from("whatsapp_quote_requests")
        .select("id,business_name,city,phone,products,quantity,notes,created_at")
        .eq("distributor_id", userId).order("created_at", { ascending: false }).order("id")
        .range(page * 20, page * 20 + 19);
      if (error) throw error;
      return data;
    },
    refetchInterval: 30_000,
  });
  return <section className="mt-6 min-w-0 border-t pt-6">
    <div className="flex items-center justify-between gap-2">
      <h2 className="font-black">طلبات عروض الثمن</h2>
      <Button variant="outline" onClick={() => refetch()}>تحديث</Button>
    </div>
    {isPending ? <p role="status" className="mt-3">جاري تحميل الطلبات…</p>
      : isError ? <p role="alert" className="mt-3">تعذر تحميل الطلبات. عاود التحديث.</p>
      : !data?.length ? <p className="mt-3 text-sm text-muted-foreground">ما كاين حتى طلب فهاد الصفحة.</p>
      : <ul className="mt-3 space-y-3">{data.map((request) => <li key={request.id} className="min-w-0 rounded-lg border p-4 text-sm">
        <div className="flex flex-wrap justify-between gap-2"><h3 className="font-bold">{request.business_name}</h3><time className="text-muted-foreground">{new Date(request.created_at).toLocaleString("ar-MA")}</time></div>
        <p className="mt-2 break-words">مدينة التسليم: {request.city}</p>
        <p className="mt-1 whitespace-pre-wrap break-words">المنتوجات: {request.products}</p>
        <p className="mt-1 break-words">الكمية: {request.quantity}</p>
        {request.notes && <p className="mt-1 whitespace-pre-wrap break-words">ملاحظات: {request.notes}</p>}
        <p className="mt-1">هاتف التواصل: <bdi>{request.phone}</bdi></p>
        <Button asChild variant="outline" className="mt-3"><a href={whatsappUrl(request.phone, `سلام، بخصوص طلب عرض الثمن ديال ${request.business_name}: ${request.products}، ${request.quantity}.`)} target="_blank" rel="noopener noreferrer">رد عبر واتساب</a></Button>
      </li>)}</ul>}
    <div className="mt-3 flex gap-2">
      <Button variant="outline" disabled={page === 0 || isPending} onClick={() => setPage(page - 1)}>السابق</Button>
      <Button variant="outline" disabled={isPending || isError || (data?.length ?? 0) < 20} onClick={() => setPage(page + 1)}>التالي</Button>
    </div>
  </section>;
}