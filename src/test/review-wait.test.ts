import { describe, expect, it } from "vitest";
import { isReviewWaiting, reviewOpensAt, reviewWaitMessage } from "@/lib/review-wait";

describe("review wait after an accepted request", () => {
  const acceptedAt = "2026-12-29T13:00:00Z";
  const accepted = Date.parse(acceptedAt);

  it("opens the review exactly 24 hours after acceptance", () => {
    expect(reviewOpensAt(acceptedAt)?.toISOString()).toBe("2026-12-30T13:00:00.000Z");
    expect(isReviewWaiting(acceptedAt, accepted + 23 * 3_600_000)).toBe(true);
    expect(isReviewWaiting(acceptedAt, accepted + 24 * 3_600_000)).toBe(false);
  });

  it("keeps waiting when the acceptance time is unknown", () => {
    expect(isReviewWaiting(null, accepted)).toBe(true);
    expect(reviewWaitMessage(null)).toContain("24 ساعة");
  });

  it("tells the owner the day and hour in Morocco time", () => {
    expect(reviewWaitMessage(reviewOpensAt(acceptedAt))).toContain("30/12/2026 مع 14:00");
  });
});
