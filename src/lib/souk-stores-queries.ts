import { supabase } from "@/integrations/supabase/client";
import type { SoukStoreCounts } from "@/config/souk-stores";

function readCount(value: unknown): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) throw new Error("invalid_souk_store_counts");
  return value;
}

/** Public counters only: no seller, company or visitor data is returned. */
export async function fetchSoukStoreCounts(): Promise<SoukStoreCounts> {
  const { data, error } = await supabase.rpc("souk_store_counts");
  if (error) throw error;
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("invalid_souk_store_counts");
  const counts = data as Record<string, unknown>;
  return {
    used: readCount(counts["used"]),
    new: readCount(counts["new"]),
    coffee: readCount(counts["coffee"]),
    parts: 0,
    equipment: 0,
    software: 0,
  };
}
