export const REVIEW_SENT = "تصيفط الطلب للإدارة. غادي يوصلك إشعار ملي يرجع الإعلان ظاهر.";
export const REVIEW_WAIT = "صيفطتي طلب المراجعة. تقدر تعاود من بعد 24 ساعة.";
const DAY = 864e5;

/** What the seller of a hidden listing sees: the button, "sent" while the admins have it, or "wait" inside the 24 hours. */
export function reviewState(request: { requested_at: string; pending: boolean } | undefined, now = Date.now()): "ask" | "sent" | "wait" {
  if (!request || now - new Date(request.requested_at).getTime() >= DAY) return "ask";
  return request.pending ? "sent" : "wait";
}
