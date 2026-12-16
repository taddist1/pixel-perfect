import { beforeEach, expect, it, vi } from "vitest";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));
import { DAILY_PHONE_LIMIT, contactMessages, revealSeekerPhone } from "@/lib/seeker-contact";

beforeEach(() => vi.clearAllMocks());

it("fetches the number of exactly one talent per request", async () => {
  rpc.mockResolvedValue({ data: "0612345678", error: null });
  expect(await revealSeekerPhone("seeker-1")).toEqual({ ok: true, phone: "0612345678" });
  expect(rpc).toHaveBeenCalledExactlyOnceWith("reveal_seeker_phone", { _seeker_id: "seeker-1" });
});
it("gives no number once the daily limit of 20 is reached", async () => {
  rpc.mockResolvedValue({ data: null, error: { message: "daily_limit" } });
  expect(await revealSeekerPhone("seeker-21")).toEqual({ ok: false, reason: "limit" });
  expect(DAILY_PHONE_LIMIT).toBe(20);
  expect(contactMessages.limit).toContain("20");
});
it("gives no number to signed-out visitors or for hidden numbers", async () => {
  rpc.mockResolvedValue({ data: null, error: { message: "sign_in_required" } });
  expect(await revealSeekerPhone("seeker-1")).toEqual({ ok: false, reason: "sign_in" });
  rpc.mockResolvedValue({ data: null, error: { message: "phone_unavailable" } });
  expect(await revealSeekerPhone("seeker-1")).toEqual({ ok: false, reason: "unavailable" });
});
