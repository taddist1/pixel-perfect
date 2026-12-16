import { expect, it } from "vitest";
import { publicTrustScore, reviewAverage, reviewSummaries, trustScore } from "@/lib/trust";

const profile = {
  full_name: "كفاءة تجريبية",
  city: "فاس",
  phone: "0600000000",
  avatar_url: "avatar.jpg",
  profession: "بارستا",
  experience_years: 3,
  skills: ["لاتيه آرت"],
};

it("never lets accepted or answered job requests inflate any trust score", () => {
  const input = {
    profile,
    ratingAvg: 5,
    stats: { total: 500, answered: 500, accepted: 500 },
  };

  expect(trustScore(input).score).toBe(100);
  expect(publicTrustScore(input).score).toBe(100);
  expect(publicTrustScore({ profile, ratingAvg: 5 }).score).toBe(100);
});

it("excludes hidden reviews and keeps full precision for scoring", () => {
  const reviews = [
    { seeker_id: "one", rating: 5, is_hidden: false },
    { seeker_id: "one", rating: 4, is_hidden: false },
    { seeker_id: "one", rating: 1, is_hidden: true },
  ];

  expect(reviewAverage(reviews)).toBe(4.5);
  expect(reviewSummaries(reviews)).toEqual({ one: { avg: 4.5, n: 2 } });
  expect(trustScore({ profile, ratingAvg: reviewAverage(reviews) }).score).toBe(94);
});

it("counts a hidden phone number as filled in on public listings", () => {
  const { phone: _phone, ...listed } = profile;
  expect(publicTrustScore({ profile: { ...listed, has_phone: true }, ratingAvg: 5 }).score).toBe(100);
  expect(publicTrustScore({ profile: { ...listed, has_phone: false }, ratingAvg: 5 }).score).toBe(94);
});
