import "server-only";
import { createClient } from "@supabase/supabase-js";

function getSupabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    const error = new Error("Supabase is not configured on the server.");
    error.code = "SUPABASE_NOT_CONFIGURED";
    throw error;
  }

  return { url, anonKey };
}

export async function getAuthenticatedSupabase(authorizationHeader) {
  const accessToken = authorizationHeader?.startsWith("Bearer ")
    ? authorizationHeader.slice("Bearer ".length).trim()
    : "";

  if (!accessToken) return { client: null, user: null };

  const { url, anonKey } = getSupabaseConfig();
  const client = createClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  });

  const { data, error } = await client.auth.getUser(accessToken);
  if (error || !data.user) return { client: null, user: null };

  return { client, user: data.user };
}
