import { describe, expect, it } from "vitest";
import { emergencyPhoneDigits, guestCallSchema, guestCallView, trackTokenSchema } from "@/lib/emergency";
import { siteUrl, videoShareUrl } from "@/lib/site";

const row = { status: "open", city: "آسفي", description: "الآلة ما كتسخنش", created_at: "2026-12-18T10:00:00Z", taker_name: null, taker_phone: null };

describe("guest emergency request", () => {
  it("normalises Moroccan numbers written as 06, 07, 05 or +212", () => {
    expect(emergencyPhoneDigits("06 12 34 56 78")).toBe("612345678");
    expect(emergencyPhoneDigits("0712345678")).toBe("712345678");
    expect(emergencyPhoneDigits("0522-334455")).toBe("522334455");
    expect(emergencyPhoneDigits("+212 612 345 678")).toBe("612345678");
    expect(emergencyPhoneDigits("00212612345678")).toBe("612345678");
  });

  it("rejects obviously invalid phones", () => {
    for (const phone of ["", "12345", "0812345678", "06123456789", "0600000000", "0611111111", "abcdefghij"]) {
      expect(emergencyPhoneDigits(phone)).toBeNull();
    }
  });

  it("requires consent and a 3–500 character description", () => {
    const base = { city: "آسفي", phone: "0612345678", description: "تسريب الماء", consent: true };
    expect(guestCallSchema.parse(base)).toMatchObject({ phone: "612345678", name: "" });
    expect(guestCallSchema.safeParse({ ...base, consent: false }).success).toBe(false);
    expect(guestCallSchema.safeParse({ ...base, description: "aa" }).success).toBe(false);
    expect(guestCallSchema.safeParse({ ...base, description: "a".repeat(501) }).success).toBe(false);
  });

  it("never returns a technician number before acceptance", () => {
    expect(guestCallView(row).technician).toBeNull();
    // Even if stale technician details were on the row, an open or closed request shows none.
    expect(guestCallView({ ...row, taker_name: "يوسف بناني", taker_phone: "+212612345678" }).technician).toBeNull();
    expect(guestCallView({ ...row, status: "closed", taker_name: "يوسف بناني", taker_phone: "+212612345678" }).technician).toBeNull();
  });

  it("shows only the technician's first name and number once accepted", () => {
    expect(guestCallView({ ...row, status: "taken", taker_name: "يوسف بناني", taker_phone: "+212612345678" }).technician)
      .toEqual({ name: "يوسف", phone: "+212612345678" });
  });

  it("accepts only full-length random tracking tokens", () => {
    expect(trackTokenSchema.safeParse("a".repeat(64)).success).toBe(true);
    expect(trackTokenSchema.safeParse("a".repeat(63)).success).toBe(false);
    expect(trackTokenSchema.safeParse("../" + "a".repeat(61)).success).toBe(false);
  });
});

describe("share links", () => {
  it("builds absolute public URLs without a browser", () => {
    expect(siteUrl("/")).toBe("https://kahwaty.online/");
    expect(siteUrl("/blog/barista-guide")).toBe("https://kahwaty.online/blog/barista-guide");
    expect(siteUrl("/cities/آسفي")).toBe("https://kahwaty.online/cities/%D8%A2%D8%B3%D9%81%D9%8A");
    expect(videoShareUrl("abc-123")).toBe("https://kahwaty.online/videos?v=abc-123");
  });
});
