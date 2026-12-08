import "server-only";
import { getSupabaseAdmin } from "../supabase/admin";

export type AccountLifecycle = {
  user_id: string;
  status: "active" | "pending_deletion";
  deletion_requested_at: string | null;
  scheduled_deletion_at: string | null;
  restored_at: string | null;
};

export async function getAccountLifecycle(userId: string) {
  const admin = getSupabaseAdmin();
  const { data, error } = await admin.from("account_lifecycle").select("user_id, status, deletion_requested_at, scheduled_deletion_at, restored_at").eq("user_id", userId).maybeSingle();
  if (error) throw error;
  return (data ?? { user_id: userId, status: "active" }) as AccountLifecycle;
}

export async function requireActiveAccount(userId: string) {
  const lifecycle = await getAccountLifecycle(userId);
  if (lifecycle.status !== "active") {
    const error = new Error("ACCOUNT_PENDING_DELETION");
    Object.assign(error, { code: "ACCOUNT_PENDING_DELETION", lifecycle });
    throw error;
  }
  return lifecycle;
}
