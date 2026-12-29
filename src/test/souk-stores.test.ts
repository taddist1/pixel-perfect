import { beforeEach, describe, expect, it, vi } from "vitest";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));

import { canOpenSoukStore, canSeeSoukStore, soukStoreSearch, soukStores } from "@/config/souk-stores";
import { fetchSoukStoreCounts } from "@/lib/souk-stores-queries";

beforeEach(() => vi.clearAllMocks());

describe("souk store portal", () => {
  it("keeps every current and future store in one ordered list", () => {
    expect(soukStores.map((store) => store.key)).toEqual(["used", "new", "coffee", "parts", "equipment", "software"]);
    expect(soukStoreSearch({ key: "used", href: "/souk?sec=used" })).toEqual({ sec: "used" });
    expect(soukStoreSearch({ key: "new", href: "/souk?sec=new" })).toEqual({ sec: "new" });
  });

  it("opens only active stores with at least one active listing", () => {
    expect(canOpenSoukStore({ status: "active" }, 1)).toBe(true);
    expect(canOpenSoukStore({ status: "active" }, 0)).toBe(false);
    expect(canOpenSoukStore({ status: "soon" }, 4)).toBe(false);
    const coffee = soukStores.find((store) => store.key === "coffee");
    if (!coffee) throw new Error("coffee store missing");
    expect(canOpenSoukStore(coffee, 1)).toBe(true);
  });

  it("shows pros_only stores only to accounts allowed by the coffee access check", () => {
    const coffee = soukStores.find((store) => store.key === "coffee");
    if (!coffee) throw new Error("coffee store missing");
    expect(canSeeSoukStore(coffee, false)).toBe(false);
    expect(canSeeSoukStore(coffee, true)).toBe(true);
    expect(canSeeSoukStore({ audience: "all" }, false)).toBe(true);
  });

  it("reads numeric counters and gives future stores a zero count", async () => {
    rpc.mockResolvedValue({ data: { used: 7, new: 2, coffee: 3 }, error: null });
    await expect(fetchSoukStoreCounts()).resolves.toEqual({ used: 7, new: 2, coffee: 3, parts: 0, equipment: 0, software: 0 });
    expect(rpc).toHaveBeenCalledExactlyOnceWith("souk_store_counts");
  });

  it("rejects malformed counters instead of displaying a false zero", async () => {
    rpc.mockResolvedValue({ data: { used: -1, new: 0, coffee: 0 }, error: null });
    await expect(fetchSoukStoreCounts()).rejects.toThrow("invalid_souk_store_counts");
  });
});
