// A review opens 24 hours after the request was accepted; the database enforces the same wait.
export const REVIEW_WAIT_MS = 24 * 60 * 60 * 1000;

/** When the review opens, or null when the acceptance time is unknown. */
export function reviewOpensAt(acceptedAt: string | null | undefined): Date | null {
  if (!acceptedAt) return null;
  const time = Date.parse(acceptedAt);
  return Number.isNaN(time) ? null : new Date(time + REVIEW_WAIT_MS);
}

/** True while the 24 hours have not passed yet (unknown acceptance time counts as waiting). */
export function isReviewWaiting(acceptedAt: string | null | undefined, now: number): boolean {
  const opensAt = reviewOpensAt(acceptedAt);
  return !opensAt || opensAt.getTime() > now;
}

/** Darija message telling the owner when the review opens (Morocco time). */
export function reviewWaitMessage(opensAt: Date | null): string {
  if (!opensAt || Number.isNaN(opensAt.getTime())) return "⏳ التقييم كيتفتح 24 ساعة من بعد قبول الطلب ديالك.";
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Casablanca", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(opensAt);
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `⏳ باقي ما دازتش 24 ساعة على قبول الطلب. تقدر تقيّم من نهار ${part("day")}/${part("month")}/${part("year")} مع ${part("hour")}:${part("minute")}.`;
}
