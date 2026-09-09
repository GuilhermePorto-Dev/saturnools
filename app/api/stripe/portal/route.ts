/* eslint-disable @typescript-eslint/no-explicit-any */
import { getAuthenticatedSupabase } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { stripeRequest } from "@/lib/stripe/server";
import { ensureStripePriceConfig } from "@/lib/stripe/config";
import { requireApiRateLimit } from "@/lib/security/rate-limit";
import { requireActiveAccount } from "@/lib/account/lifecycle";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    if (!process.env.NEXT_PUBLIC_SITE_URL || !process.env.STRIPE_SECRET_KEY || !process.env.SUPABASE_SERVICE_ROLE_KEY) return Response.json({ error: "A assinatura ainda não está configurada no servidor." }, { status: 503 });
    const { client, user } = await getAuthenticatedSupabase(request.headers.get("authorization"));
    if (!user) return Response.json({ error: "Você precisa estar autenticado.", code: "AUTH_REQUIRED" }, { status: 401 });
    await requireActiveAccount(user.id);
    await ensureStripePriceConfig();
    await requireApiRateLimit(client, "stripe-portal", 5, 60);
    const { data: planData, error: planError } = await client?.rpc("get_my_plan_limits") ?? { data: null, error: new Error("Plan lookup unavailable.") };
    if (planError) throw planError;
    const planRow = Array.isArray(planData) ? planData[0] : planData;
    if (!planRow?.is_plus) return Response.json({ error: "O Customer Portal está disponível apenas para assinantes Plus." }, { status: 403 });
    const admin = getSupabaseAdmin();
    const { data: subscription } = await admin.from("subscriptions").select("stripe_customer_id").eq("user_id", user.id).maybeSingle();
    if (!subscription) return Response.json({ error: "O Customer Portal está disponível apenas para assinantes Plus." }, { status: 403 });
    const portal = await stripeRequest("billing_portal/sessions", "POST", new URLSearchParams({ customer: subscription.stripe_customer_id, return_url: `${process.env.NEXT_PUBLIC_SITE_URL}/planos` }));
    return Response.json({ url: portal.url });
  } catch (error: any) {
    if (error?.code === "ACCOUNT_PENDING_DELETION") return Response.json({ error: "Sua conta está bloqueada e programada para exclusão.", code: error.code }, { status: 423 });
    if (error?.code === "RATE_LIMIT_REACHED") return Response.json({ error: "Muitas requisições. Tente novamente em instantes.", code: error.code }, { status: 429, headers: { "Retry-After": String(error.retryAfter ?? 60) } });
    console.error("Stripe portal request failed", { code: error?.code });
    return Response.json({ error: "Não foi possível abrir o gerenciamento da assinatura." }, { status: 502 });
  }
}
