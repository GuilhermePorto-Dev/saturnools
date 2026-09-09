/* eslint-disable @typescript-eslint/no-explicit-any */
import { getAuthenticatedSupabase } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { getAccountLifecycle } from "@/lib/account/lifecycle";
import { getStripeClient } from "@/lib/stripe/server";
import { syncStripeSubscription } from "@/lib/stripe/subscription";
import { requireApiRateLimit } from "@/lib/security/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const { client, user } = await getAuthenticatedSupabase(request.headers.get("authorization"));
    if (!client || !user) return Response.json({ error: "Autenticação necessária." }, { status: 401 });
    await requireApiRateLimit(client, "account-reactivate", 5, 3600);

    const lifecycle = await getAccountLifecycle(user.id);
    if (lifecycle.status !== "pending_deletion" || !lifecycle.scheduled_deletion_at || new Date(lifecycle.scheduled_deletion_at) <= new Date()) {
      return Response.json({ error: "O prazo de reativação da conta terminou.", code: "REACTIVATION_WINDOW_CLOSED" }, { status: 409 });
    }

    const admin = getSupabaseAdmin();
    const { data: subscription, error: subscriptionError } = await admin.from("subscriptions")
      .select("stripe_customer_id, stripe_subscription_id, status, cancel_at_period_end, current_period_end")
      .eq("user_id", user.id).maybeSingle();
    if (subscriptionError) throw subscriptionError;

    if (subscription?.stripe_subscription_id && subscription.cancel_at_period_end && subscription.current_period_end && new Date(subscription.current_period_end) > new Date()) {
      const stripe = getStripeClient();
      const updated: any = await stripe.subscriptions.update(subscription.stripe_subscription_id, { cancel_at_period_end: false });
      await syncStripeSubscription(admin, updated, user.id, subscription.stripe_customer_id, undefined, true);
    }

    const now = new Date().toISOString();
    const { data: restored, error } = await admin.from("account_lifecycle").update({ status: "active", restored_at: now, updated_at: now }).eq("user_id", user.id).eq("status", "pending_deletion").select("user_id, status, deletion_requested_at, scheduled_deletion_at, restored_at").single();
    if (error) throw error;
    return Response.json({ success: true, lifecycle: restored });
  } catch (error: any) {
    if (error?.code === "RATE_LIMIT_REACHED") return Response.json({ error: "Muitas requisições. Tente novamente em instantes." }, { status: 429 });
    console.error("Account reactivation failed", { code: error?.code });
    return Response.json({ error: "Não foi possível reativar sua conta agora." }, { status: 500 });
  }
}
