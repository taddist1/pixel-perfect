// مؤشر الثقة: إكمال الملف 40% + متوسط التقييمات الظاهرة 60% + تعديل الإدارة
export type TrustInput = {
  profile: { full_name?: string | null; city?: string | null; phone?: string | null; has_phone?: boolean | null; avatar_url?: string | null; profession?: string | null; experience_years?: number | null; skills?: string[] | null };
  ratingAvg?: number | null | undefined;
  adjustment?: number | null | undefined;
};

/** Job requests are conversations, not verified work, and never affect trust. */
/** Public listings hide numbers, so they report has_phone instead of the number itself. */
export function trustScore({ profile: p, ratingAvg, adjustment }: TrustInput) {
  const checks = [p.full_name, p.city, p.phone || p.has_phone, p.avatar_url, p.profession, p.experience_years != null, (p.skills ?? []).length > 0];
  const completion = checks.filter(Boolean).length / checks.length;
  const rating = ratingAvg ? ratingAvg / 5 : 0;
  const raw = Math.round(completion * 40 + rating * 60 + (adjustment ?? 0));
  const score = Math.max(0, Math.min(100, raw));
  return { score, ...trustBadge(score) };
}

export type PublicTrustInput = TrustInput;

/** Public and account scores share the same verified, visible-review inputs. */
export function publicTrustScore(input: PublicTrustInput) {
  return trustScore(input);
}

export type ReviewRating = { rating: number; is_hidden?: boolean | null };

export function visibleReviews<T extends ReviewRating>(reviews: readonly T[]) {
  return reviews.filter((review) => !review.is_hidden);
}

/** Full precision is retained for scoring; only the displayed stars are rounded. */
export function reviewAverage(reviews: readonly ReviewRating[]) {
  const visible = visibleReviews(reviews);
  return visible.length ? visible.reduce((sum, review) => sum + review.rating, 0) / visible.length : null;
}

export function reviewSummaries(reviews: readonly (ReviewRating & { seeker_id: string })[]) {
  const grouped = new Map<string, ReviewRating[]>();
  for (const review of visibleReviews(reviews)) {
    grouped.set(review.seeker_id, [...(grouped.get(review.seeker_id) ?? []), review]);
  }
  return Object.fromEntries([...grouped].map(([id, rows]) => [id, { avg: reviewAverage(rows)!, n: rows.length }]));
}

export function trustBadge(score: number) {
  if (score >= 80) return { icon: "🏆", label: "موثوق" };
  if (score >= 60) return { icon: "🥈", label: "جيد" };
  if (score >= 35) return { icon: "🥉", label: "ناشئ" };
  return { icon: "🌱", label: "جديد" };
}

export const criteria = [
  ["quality", "جودة العمل"],
  ["commitment", "الالتزام"],
  ["communication", "التواصل"],
  ["professionalism", "الاحترافية"],
] as const;
export type CriterionKey = (typeof criteria)[number][0];
