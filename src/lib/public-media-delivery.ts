import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

/** Visitor-level client used by public media routes after their own validation. */
function mediaFetch(key: string): typeof fetch {
  return (input, init) => {
    const headers = new Headers(init?.headers);
    if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
    headers.set("apikey", key);
    return fetch(input, { ...init, headers });
  };
}

export function publicMediaClient() {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  const url = process.env["SUPABASE_URL"];
  if (!key || !url) throw new Error("Public backend configuration is missing.");
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: mediaFetch(key) },
  });
}

/** Validates a media request's bearer token and keeps all reads caller-scoped. */
export async function authenticatedMediaClient(request: Request) {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  const url = process.env["SUPABASE_URL"];
  if (!key || !url) throw new Error("Backend configuration is missing.");
  const authorization = request.headers.get("authorization");
  const token = authorization?.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!token || token.split(".").length !== 3) return null;
  const supabase = createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: mediaFetch(key), headers: { Authorization: `Bearer ${token}` } },
  });
  const { data, error } = await supabase.auth.getClaims(token);
  if (error || !data?.claims.sub) return null;
  return { supabase, userId: data.claims.sub };
}

/**
 * Streams an authorized file without exposing its storage URL. The short-lived
 * storage URL stays server-side; the browser receives only this request's bytes.
 */
export async function streamPublicFile(bucket: string, path: string, request: Request): Promise<Response> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.storage.from(bucket).createSignedUrl(path, 30);
    if (error || !data?.signedUrl) return new Response("Not found", { status: 404 });
    const range = request.headers.get("range");
    const upstream = await fetch(data.signedUrl, {
      redirect: "manual",
      ...(range ? { headers: { Range: range } } : {}),
    });
    if (!upstream.ok) return new Response("Not found", { status: 404 });
    const headers = new Headers({ "Cache-Control": "private, no-store, max-age=0" });
    for (const name of ["content-type", "content-length", "content-range", "accept-ranges"]) {
      const value = upstream.headers.get(name);
      if (value) headers.set(name, value);
    }
    return new Response(upstream.body, { status: upstream.status, headers });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
