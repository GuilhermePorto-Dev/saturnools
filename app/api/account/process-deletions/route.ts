import { createHash, timingSafeEqual } from "node:crypto";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// O hash iguala os tamanhos, exigência do timingSafeEqual.
function secretsMatch(provided: string, expected: string) {
  const digest = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(digest(provided), digest(expected));
}

async function processDeletions(request: Request) {
  // Vercel Cron envia automaticamente Authorization: Bearer <CRON_SECRET>.
  // O nome específico também é aceito para execução por outros schedulers.
  const expected = process.env.ACCOUNT_DELETION_CRON_SECRET ?? process.env.CRON_SECRET;
  const provided = request.headers.get("x-account-deletion-secret") ?? request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!expected || !provided || !secretsMatch(provided, expected)) return Response.json({ error: "Não autorizado." }, { status: 401 });

  const admin = getSupabaseAdmin();
  const { data: accounts, error } = await admin.from("account_lifecycle")
    .select("user_id, scheduled_deletion_at")
    .eq("status", "pending_deletion")
    .lte("scheduled_deletion_at", new Date().toISOString())
    .limit(100);
  if (error) return Response.json({ error: "Não foi possível carregar as exclusões pendentes." }, { status: 500 });

  const results = [];
  for (const account of accounts ?? []) {
    try {
      const { data: subscription } = await admin.from("subscriptions").select("stripe_customer_id, stripe_subscription_id, status, current_period_end, cancel_at_period_end").eq("user_id", account.user_id).maybeSingle();
      if (subscription?.stripe_customer_id) {
        await admin.from("account_billing_retention").upsert({
          stripe_customer_id: subscription.stripe_customer_id,
          stripe_subscription_id: subscription.stripe_subscription_id,
          status: subscription.status,
          current_period_end: subscription.current_period_end,
          cancel_at_period_end: subscription.cancel_at_period_end,
        }, { onConflict: "stripe_customer_id" });
      }

      const { data: files } = await admin.storage.from("saved-items").list(account.user_id, { limit: 1000 });
      if (files?.length) await admin.storage.from("saved-items").remove(files.map((file) => `${account.user_id}/${file.name}`));
      const { error: deleteError } = await admin.auth.admin.deleteUser(account.user_id);
      if (deleteError) throw deleteError;
      results.push({ user_id: account.user_id, deleted: true });
    } catch (deletionError) {
      console.error("Scheduled account deletion failed", { userId: account.user_id, error: deletionError });
      results.push({ user_id: account.user_id, deleted: false });
    }
  }
  return Response.json({ processed: results.length, results });
}

export async function GET(request: Request) {
  return processDeletions(request);
}

export async function POST(request: Request) {
  return processDeletions(request);
}
