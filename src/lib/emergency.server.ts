import { getRequestHeader } from "@tanstack/react-start/server";
import { cities as fallbackCities } from "@/lib/constants";
import { GUEST_LIMIT_MESSAGE, guestCallView, type GuestCallView } from "@/lib/emergency";

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** One-way fingerprint of the caller's network address; the address itself is never stored. */
async function clientKey(): Promise<string | null> {
  const address = (getRequestHeader("cf-connecting-ip") ?? getRequestHeader("x-forwarded-for")?.split(",")[0])?.trim();
  return address ? sha256Hex(`kahwaty-emergency:${address}`) : null;
}

const tokenHash = (token: string) => sha256Hex(`kahwaty-track:${token}`);

export type GuestCallResult = { ok: true; token: string } | { ok: false; error: string };

/** Stores a signed-out visitor's request after the abuse limits; only the hash of the tracking token is kept. */
export async function createGuestCall(input: { city: string; phone: string; description: string; name: string }): Promise<GuestCallResult> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: managed } = await supabaseAdmin.from("cities").select("name");
  const known = managed?.length ? managed.map((c) => c.name) : fallbackCities;
  if (!known.includes(input.city)) return { ok: false, error: "اختار مدينة من اللائحة." };

  const { data: slot, error: slotError } = await supabaseAdmin.rpc("claim_service_call_slot", {
    _phone_key: input.phone, // The database skips the per-connection limit when no address is known (null).
    _client_key: (await clientKey()) as string,
  });
  if (slotError) return { ok: false, error: "تعذر إرسال الطلب. عاود المحاولة." };
  if (slot !== "ok") return { ok: false, error: GUEST_LIMIT_MESSAGE };

  const token = [...crypto.getRandomValues(new Uint8Array(32))].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  const { data: created, error } = await supabaseAdmin.from("service_calls").insert({
    owner_id: null, owner_name: input.name, city: input.city, phone: `+212${input.phone}`,
    description: input.description, guest_token_hash: await tokenHash(token),
  }).select("created_at").single();
  if (error || !created) return { ok: false, error: "تعذر إرسال الطلب. عاود المحاولة." };
  const { sendQueuedPush } = await import("@/lib/push.server");
  // A visitor's request sends only its own alerts (same transaction, so same timestamp), never other members' queue.
  await sendQueuedPush({ url: "/emergency", body: input.description, createdAt: created.created_at }).catch(() => {});
  return { ok: true, token };
}

export async function readGuestCall(token: string): Promise<GuestCallView | null> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("service_calls")
    .select("status,city,description,created_at,taker_name,taker_phone")
    .eq("guest_token_hash", await tokenHash(token)).maybeSingle();
  if (error) throw new Error("تعذر تحميل الطلب.");
  return data ? guestCallView(data) : null;
}

export async function closeGuestCall(token: string): Promise<boolean> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("service_calls").update({ status: "closed" })
    .eq("guest_token_hash", await tokenHash(token)).select("id");
  if (error) throw new Error("تعذر سدّ الطلب.");
  return (data?.length ?? 0) === 1;
}
