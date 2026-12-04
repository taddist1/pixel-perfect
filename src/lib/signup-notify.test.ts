import { describe, expect, it } from "vitest";
import { isFreshSignup, signupContact } from "./signup-notify";

const now = Date.parse("2026-12-04T10:00:00Z");

describe("Signup owner alert", () => {
  it("alerts for an account created minutes ago", () => {
    expect(isFreshSignup("2026-12-04T09:55:00Z", now)).toBe(true);
  });
  it("does not alert for an old account signing in again", () => {
    expect(isFreshSignup("2026-12-04T09:00:00Z", now)).toBe(false);
    expect(isFreshSignup(null, now)).toBe(false);
  });
  it("shows the real phone number for phone accounts", () => {
    expect(signupContact("212612345678@phone.kahwaty.online")).toEqual({ method: "phone", contact: "+212612345678" });
    expect(signupContact("someone@example.com")).toEqual({ method: "email", contact: "someone@example.com" });
  });
});
