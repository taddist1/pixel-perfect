import { expect, it } from "vitest";
import { publicTrustScore, trustScore } from "@/lib/trust";

const profile = {
  full_name: "كفاءة تجريبية",
  city: "فاس",
  phone: "0600000000",
  avatar_url: "avatar.jpg",
  profession: "بارستا",
  experience_years: 3,
  skills: ["لاتيه آرت"],
};

it("keeps self-reported accepted requests out of the public trust score", () => {
  const input = {
    profile,
    ratingAvg: 5,
    stats: { total: 5, answered: 5, accepted: 5 },
  };

  expect(trustScore(input).score).toBe(100);
  expect(publicTrustScore(input).score).toBe(50);
});
