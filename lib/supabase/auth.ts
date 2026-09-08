import { getSupabaseClient } from "./client";

export async function signOutUser() {
  const supabase = getSupabaseClient();
  if (supabase) await supabase.auth.signOut();
}
