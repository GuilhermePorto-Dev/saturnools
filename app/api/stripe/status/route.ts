/* eslint-disable @typescript-eslint/no-explicit-any */
import { getAuthenticatedSupabase } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { stripeRequest, toIsoTimestamp } from "@/lib/stripe/server";
import { ensureStripePriceConfig } from "@/lib/stripe/config";
import { requireApiRateLimit } from "@/lib/security/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const RECONCILIATION_INTERVAL_MS = 15 * 60 * 1000;

async function reconcileIfNeeded(admin: any, row: any) {
  if (!row?.stripe_subscription_id || !["active", "trialing"].includes(row.status)) return;
  const periodEnd = row.current_period_end ? new Date(row.current_period_end).getTime() : 0;
  if (periodEnd > Date.now()) return;
  const lastReconciled = row.last_reconciled_at ? new Date(row.last_reconciled_at).getTime() : 0;
  if (lastReconciled && Date.now() - lastReconciled < RECONCILIATION_INTERVAL_MS) return;

  try {
    const subscription = await stripeRequest(`subscriptions/${encodeURIComponent(row.stripe_subscription_id)}`);
    const item = subscription?.items?.data?.[0];
    const { error } = await admin.rpc("sync_subscription", {
      p_user_id: row.user_id,
      p_stripe_customer_id: subscription.customer || row.stripe_customer_id,
      p_stripe_subscription_id: subscription.id,
      p_stripe_price_id: item?.price?.id || item?.price || null,
      p_status: subscription.status,
      p_current_period_start: toIsoTimestamp(subscription.current_period_start ?? item?.current_period_start),
      p_current_period_end: toIsoTimestamp(subscription.current_period_end ?? item?.current_period_end),
      p_cancel_at_period_end: Boolean(subscription.cancel_at_period_end),
      p_event_created: null,
      p_event_id: null,
      p_force: true,
    });
    if (error) throw error;
  } catch (error: any) {
    // Falha de reconciliação não concede acesso; o próximo intervalo tentará novamente.
    console.error("Stripe subscription reconciliation failed", { code: error?.code });
  } finally {
    await admin.from("subscriptions").update({ last_reconciled_at: new Date().toISOString() }).eq("user_id", row.user_id);
  }
}

export async function GET(request: Request) {
  try {
    const { client, user } = await getAuthenticatedSupabase(request.headers.get("authorization"));
    if (!client || !user) return Response.json({ error: "Autenticação necessária." }, { status: 401 });
    await ensureStripePriceConfig();
    await requireApiRateLimit(client, "stripe-status", 30, 60);
    const admin = getSupabaseAdmin();
    const { data: localSubscription, error: localError } = await admin.from("subscriptions").select("user_id, stripe_customer_id, stripe_subscription_id, status, current_period_end, last_reconciled_at").eq("user_id", user.id).maybeSingle();
    if (localError) throw localError;
    await reconcileIfNeeded(admin, localSubscription);
    const { data, error } = await client.from("subscriptions").select("status, cancel_at_period_end, current_period_end").eq("user_id", user.id).maybeSingle();
    if (error) throw error;
    const { data: planData, error: planError } = await client.rpc("get_my_plan_limits");
    if (planError) throw planError;
    const plan = Array.isArray(planData) ? planData[0] : planData;
    const isPlus = Boolean(plan?.is_plus);
    return Response.json({ plan: isPlus ? "Plus" : "Free", isPlus, subscription: data ?? null });
  } catch (error: any) {
    if (error?.code === "RATE_LIMIT_REACHED") return Response.json({ error: "Muitas requisições. Tente novamente em instantes.", code: error.code }, { status: 429, headers: { "Retry-After": String(error.retryAfter ?? 60) } });
    if (error?.code === "SUPABASE_NOT_CONFIGURED") return Response.json({ error: "Supabase não configurado." }, { status: 503 });
    console.error("Stripe status lookup failed", { code: error?.code });
    return Response.json({ error: "Não foi possível consultar o plano." }, { status: 503 });
  }
}
