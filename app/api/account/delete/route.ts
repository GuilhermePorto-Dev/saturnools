import { getAuthenticatedSupabase } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { getAccountLifecycle } from "@/lib/account/lifecycle";
import { getStripeClient } from "@/lib/stripe/server";
import { syncStripeSubscription } from "@/lib/stripe/subscription";
import { requireApiRateLimit } from "@/lib/security/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const authorization = request.headers.get("authorization");
  let user;
  try {
    const authenticated = await getAuthenticatedSupabase(authorization);
    user = authenticated.user;
    if (authenticated.client) await requireApiRateLimit(authenticated.client, "account-delete", 2, 3600);
  } catch (error) {
    if ((error as { code?: string })?.code === "RATE_LIMIT_REACHED") return Response.json({ error: "Muitas requisições. Tente novamente em instantes.", code: (error as { code?: string }).code }, { status: 429, headers: { "Retry-After": String((error as { retryAfter?: number }).retryAfter ?? 3600) } });
    console.error("Account deletion authentication failed", error);
    return Response.json({ error: "Não foi possível verificar sua sessão." }, { status: 503 });
  }
  if (!user) return Response.json({ error: "Não autenticado." }, { status: 401 });

  const existing = await getAccountLifecycle(user.id);
  if (existing.status === "pending_deletion") return Response.json({ success: true, lifecycle: existing });

  const admin = getSupabaseAdmin();
  const { data: subscription, error: subscriptionError } = await admin.from("subscriptions")
    .select("stripe_customer_id, stripe_subscription_id, status, cancel_at_period_end, current_period_end")
    .eq("user_id", user.id).maybeSingle();
  if (subscriptionError) return Response.json({ error: "Não foi possível consultar sua assinatura." }, { status: 503 });

  let subscriptionSyncPending = false;
  if (subscription?.stripe_subscription_id && !["canceled", "incomplete_expired"].includes(subscription.status) && !subscription.cancel_at_period_end) {
    try {
      const stripe = getStripeClient();
      const updated = await stripe.subscriptions.update(subscription.stripe_subscription_id, { cancel_at_period_end: true });
      try { await syncStripeSubscription(admin, updated, user.id, subscription.stripe_customer_id, undefined, true); } catch { subscriptionSyncPending = true; }
    } catch (error) {
      console.error("Could not schedule Stripe cancellation", error);
      return Response.json({ error: "Não foi possível agendar o cancelamento da assinatura. A conta não foi bloqueada." }, { status: 502 });
    }
  }

  const requestedAt = new Date();
  const scheduledAt = new Date(requestedAt.getTime() + 30 * 24 * 60 * 60 * 1000);
  const { data: lifecycle, error } = await admin.from("account_lifecycle").upsert({
    user_id: user.id,
    status: "pending_deletion",
    deletion_requested_at: requestedAt.toISOString(),
    scheduled_deletion_at: scheduledAt.toISOString(),
    restored_at: null,
    updated_at: requestedAt.toISOString(),
  }, { onConflict: "user_id" }).select("user_id, status, deletion_requested_at, scheduled_deletion_at, restored_at").single();
  if (error) return Response.json({ error: "Não foi possível programar a exclusão da conta." }, { status: 500 });
  return Response.json({ success: true, subscriptionSyncPending, lifecycle });
}
