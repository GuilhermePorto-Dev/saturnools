/* eslint-disable @typescript-eslint/no-explicit-any */
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { getAuthenticatedSupabase } from "@/lib/supabase/server";
import { getStripeClient } from "@/lib/stripe/server";
import { syncStripeSubscription } from "@/lib/stripe/subscription";
import { ensureStripePriceConfig } from "@/lib/stripe/config";
import { requireApiRateLimit } from "@/lib/security/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const { client, user } = await getAuthenticatedSupabase(request.headers.get("authorization"));
    if (!client || !user) return Response.json({ error: "Autenticação necessária.", code: "AUTH_REQUIRED" }, { status: 401 });
    await ensureStripePriceConfig();
    await requireApiRateLimit(client, "stripe-reactivate", 5, 60);

    const admin = getSupabaseAdmin();
    const { data: subscription, error } = await admin.from("subscriptions")
      .select("user_id, stripe_customer_id, stripe_subscription_id, status, cancel_at_period_end, current_period_end")
      .eq("user_id", user.id).maybeSingle();
    if (error) throw error;
    if (!subscription?.stripe_subscription_id) return Response.json({ error: "Assinatura não encontrada.", code: "SUBSCRIPTION_NOT_FOUND" }, { status: 404 });
    if (!subscription.cancel_at_period_end) return Response.json({ error: "Não existe cancelamento agendado para esta assinatura.", code: "NO_SCHEDULED_CANCELLATION" }, { status: 409 });

    const { data: planData, error: planError } = await client.rpc("get_my_plan_limits");
    if (planError) throw planError;
    const plan = Array.isArray(planData) ? planData[0] : planData;
    if (!plan?.is_plus) return Response.json({ error: "O período da assinatura já terminou.", code: "SUBSCRIPTION_EXPIRED" }, { status: 409 });

    const stripe = getStripeClient();
    const updated: any = await stripe.subscriptions.update(subscription.stripe_subscription_id, { cancel_at_period_end: false });
    let syncPending = false;
    try {
      await syncStripeSubscription(admin, updated, user.id, subscription.stripe_customer_id, undefined, true);
    } catch (syncError: any) {
      syncPending = true;
      console.error("Stripe reactivation synchronization failed", { code: syncError?.code });
    }

    return Response.json({
      success: true,
      syncPending,
      subscription: {
        status: updated.status,
        cancel_at_period_end: Boolean(updated.cancel_at_period_end),
        current_period_end: (updated.current_period_end ?? updated.items?.data?.[0]?.current_period_end) ? new Date((updated.current_period_end ?? updated.items?.data?.[0]?.current_period_end) * 1000).toISOString() : subscription.current_period_end,
      },
    });
  } catch (error: any) {
    if (error?.code === "RATE_LIMIT_REACHED") return Response.json({ error: "Muitas requisições. Tente novamente em instantes.", code: error.code }, { status: 429, headers: { "Retry-After": String(error.retryAfter ?? 60) } });
    console.error("Stripe reactivation request failed", { code: error?.code });
    return Response.json({ error: "Não foi possível reativar a assinatura." }, { status: 500 });
  }
}
