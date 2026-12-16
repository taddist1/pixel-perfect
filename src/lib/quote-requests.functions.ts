import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { submitQuoteRequestSchema, quoteRequestMessage, quotePhoneKey, QUOTE_LIMIT_MESSAGE } from "@/lib/quote-requests";
import { isCoffeeDistributor } from "@/lib/distributor-profile";
import { whatsappUrl } from "@/lib/whatsapp";

/** One-way fingerprint of the caller's network address; the address itself is never stored. */
async function clientKey(): Promise<string | null> {
  const address = (getRequestHeader("cf-connecting-ip") ?? getRequestHeader("x-forwarded-for")?.split(",")[0])?.trim();
  if (!address) return null;
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`kahwaty-quote:${address}`));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** Public submission: no private records are ever returned to the visitor. */
export const saveWhatsappQuoteRequest = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => submitQuoteRequestSchema.parse(input))
  .handler(async ({ data }) => {
    const { createPublicClient } = await import("@/lib/supabase-public.server");
    const { data: distributor, error: lookupError } = await createPublicClient()
      .from("public_seekers").select("id,profession,phone,company_name,full_name")
      .eq("id", data.distributor_id).maybeSingle();
    if (lookupError || !distributor?.phone || !isCoffeeDistributor(distributor.profession)) {
      throw new Error("هاد الموزع ما متاحش دابا. عاود المحاولة من بعد.");
    }
    // Privilege is limited to inserting a validated request for a public distributor.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // Spam guard: a slot is claimed per phone and per connection before anything is stored.
    const { data: slot, error: slotError } = await supabaseAdmin.rpc("claim_quote_request_slot", {
      _request_id: data.id, _phone_key: quotePhoneKey(data.phone), // The database skips the per-connection limit when no address is known (null).
      _client_key: (await clientKey()) as string,
    });
    if (slotError) throw new Error("تعذر حفظ الطلب. عاود المحاولة؛ واتساب ما تحلش.");
    if (slot !== "ok") throw new Error(QUOTE_LIMIT_MESSAGE);
    const { error } = await supabaseAdmin.from("whatsapp_quote_requests")
      .upsert(data, { onConflict: "id", ignoreDuplicates: true });
    if (error) throw new Error("تعذر حفظ الطلب. عاود المحاولة؛ واتساب ما تحلش.");
    const { data: stored, error: readError } = await supabaseAdmin.from("whatsapp_quote_requests")
      .select("id").match(data).maybeSingle();
    if (readError || !stored) throw new Error("تعذر تأكيد حفظ هاد التفاصيل. افتح طلب جديد وحاول مرة أخرى.");
    const target = distributor.company_name?.trim() || distributor.full_name || "";
    return { url: whatsappUrl(distributor.phone, `${quoteRequestMessage(data, target)}\n• هاتف التواصل: ${data.phone}`) };
  });