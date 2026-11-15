import { PostgrestClient } from "@supabase/postgrest-js";
import type { Database } from "./types";

/**
 * Lightweight database client for public, signed-out pages (menu, deals, checkout, tracking).
 *
 * It only talks to the REST API (tables + RPC), which is all customers need. The full
 * `supabase` client (auth, realtime, storage) stays in `./client` for staff pages, so
 * customer pages download far less JavaScript and become tappable sooner.
 * Uses the same publishable key and the same RLS-protected endpoints as before.
 */
function create() {
  const url = import.meta.env["VITE_SUPABASE_URL"] || process.env["SUPABASE_URL"];
  const key =
    import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] || process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) throw new Error("Missing Supabase URL or publishable key");
  // New-style publishable keys are not JWTs, so they go only in the `apikey` header.
  const isNewKey = key.startsWith("sb_publishable_") || key.startsWith("sb_secret_");
  return new PostgrestClient<Database>(`${url}/rest/v1`, {
    headers: isNewKey ? { apikey: key } : { apikey: key, Authorization: `Bearer ${key}` },
  });
}

let client: ReturnType<typeof create> | undefined;

/** Public (anonymous) database access. Created on first use. */
export function publicDb() {
  client ??= create();
  return client;
}
