import { getAuthenticatedSupabase } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { stripeRequest } from "@/lib/stripe/server";
import { ensureStripePriceConfig } from "@/lib/stripe/config";
import { requireApiRateLimit } from "@/lib/security/rate-limit";
import { requireActiveAccount } from "@/lib/account/lifecycle";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const priceId = process.env.STRIPE_PLUS_PRICE_ID;
  const appUrl = process.env.NEXT_PUBLIC_SITE_URL;
  let stage = "configuration";

  if (!priceId || !appUrl || !process.env.STRIPE_SECRET_KEY || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return Response.json({ error: "A assinatura ainda não está configurada no servidor." }, { status: 503 });
  }

  let user;
  let client;
  try {
    stage = "authentication";
    ({ user, client } = await getAuthenticatedSupabase(request.headers.get("authorization")));
  } catch (error) {
    if ((error as { code?: string })?.code === "ACCOUNT_PENDING_DELETION") return Response.json({ error: "Sua conta está bloqueada e programada para exclusão.", code: "ACCOUNT_PENDING_DELETION" }, { status: 423 });
    console.error("Stripe checkout authentication failed", error);
    return Response.json({ error: "Não foi possível validar sua sessão." }, { status: 401 });
  }

  if (!user) return Response.json({ error: "Você precisa estar autenticado para assinar o Plus.", code: "AUTH_REQUIRED" }, { status: 401 });
  try {
    await requireActiveAccount(user.id);
    stage = "billing_config";
    await ensureStripePriceConfig();
    stage = "rate_limit";
    await requireApiRateLimit(client, "stripe-checkout", 3, 600);
    stage = "plan_lookup";
    const { data: planData, error: planError } = await client?.rpc("get_my_plan_limits") ?? { data: null, error: new Error("Plan lookup unavailable.") };
    if (planError) throw planError;
    const planRow = Array.isArray(planData) ? planData[0] : planData;
    if (planRow?.is_plus) return Response.json({ error: "Sua conta já possui o plano Plus.", code: "ALREADY_PLUS" }, { status: 409 });
    stage = "subscription_lookup";
    const admin = getSupabaseAdmin();
    const { data: existing } = await admin.from("subscriptions").select("stripe_customer_id").eq("user_id", user.id).maybeSingle();

    let customerId = existing?.stripe_customer_id;
    if (!customerId) {
      if (user.email) {
        stage = "stripe_customer_lookup";
        const customers = await stripeRequest(`customers?email=${encodeURIComponent(user.email)}&limit=10`);
        const existingCustomer = (customers.data ?? []).find((customer: { email?: string; metadata?: { user_id?: string } }) => customer.metadata?.user_id === user.id || customer.email === user.email);
        customerId = existingCustomer?.id;
      }
    }
    if (!customerId) {
      stage = "stripe_customer_create";
      const customerParams = new URLSearchParams({ "metadata[user_id]": user.id });
      if (user.email) customerParams.set("email", user.email);
      const customer = await stripeRequest("customers", "POST", customerParams);
      customerId = customer.id;
    }
    stage = "subscription_upsert";
    const { error: subscriptionError } = await admin.from("subscriptions").upsert({ user_id: user.id, stripe_customer_id: customerId }, { onConflict: "user_id" });
    if (subscriptionError) throw subscriptionError;

    stage = "checkout_session_create";
    const form = new URLSearchParams({
    mode: "subscription",
    "line_items[0][price]": priceId,
    "line_items[0][quantity]": "1",
    success_url: `${appUrl.replace(/\/$/, "")}/planos?checkout=success`,
    cancel_url: `${appUrl.replace(/\/$/, "")}/planos?checkout=cancelled`,
    customer: customerId,
    client_reference_id: user.id,
    "metadata[user_id]": user.id,
    "metadata[plan]": "plus",
    "subscription_data[metadata][user_id]": user.id,
    "subscription_data[metadata][plan]": "plus",
    });
    const session = await stripeRequest("checkout/sessions", "POST", form);
    if (!session.url) return Response.json({ error: "Não foi possível iniciar o checkout. Tente novamente." }, { status: 502 });
    return Response.json({ url: session.url });
  } catch (error) {
    if ((error as { code?: string })?.code === "RATE_LIMIT_REACHED") return Response.json({ error: "Muitas requisições. Tente novamente em instantes.", code: (error as { code?: string }).code }, { status: 429, headers: { "Retry-After": String((error as { retryAfter?: number }).retryAfter ?? 60) } });
    console.error("Stripe checkout request failed", {
      stage,
      code: (error as { code?: string })?.code,
      message: error instanceof Error ? error.message : String(error),
    });
    return Response.json({ error: "Não foi possível conectar ao checkout. Tente novamente." }, { status: 502 });
  }
}
