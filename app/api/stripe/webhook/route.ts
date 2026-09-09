/* eslint-disable @typescript-eslint/no-explicit-any */
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { stripeRequest, verifyStripeSignature } from "@/lib/stripe/server";
import { syncStripeSubscription } from "@/lib/stripe/subscription";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function findUserId(admin: any, object: any, customerId?: string) {
  const metadataUserId = object?.metadata?.user_id || object?.client_reference_id;
  if (metadataUserId) return metadataUserId;
  if (!customerId) return null;
  const { data } = await admin.from("subscriptions").select("user_id").eq("stripe_customer_id", customerId).maybeSingle();
  return data?.user_id || null;
}

async function hasRetainedBilling(admin: any, customerId?: string) {
  if (!customerId) return false;
  const { data } = await admin.from("account_billing_retention").select("stripe_customer_id").eq("stripe_customer_id", customerId).maybeSingle();
  return Boolean(data);
}

async function syncSubscription(admin: any, subscription: any, userId: string, customerId?: string, event?: any, force = false) {
  await syncStripeSubscription(admin, subscription, userId, customerId, event, force);
}

export async function POST(request: Request) {
  const payload = await request.text();
  if (!verifyStripeSignature(payload, request.headers.get("stripe-signature"))) {
    return Response.json({ error: "Assinatura inválida." }, { status: 400 });
  }

  let event: any;
  try { event = JSON.parse(payload); } catch { return Response.json({ error: "Evento inválido." }, { status: 400 }); }
  if (!event?.id || !event?.type || !event?.data?.object) return Response.json({ error: "Evento inválido." }, { status: 400 });
  const handledEvents = new Set([
    "checkout.session.completed",
    "customer.subscription.created",
    "customer.subscription.updated",
    "customer.subscription.deleted",
    "invoice.paid",
    "invoice.payment_failed",
  ]);
  if (!handledEvents.has(event.type)) return Response.json({ received: true, ignored: true });

  try {
    const admin = getSupabaseAdmin();
    const { data: inserted, error: insertError } = await admin.from("stripe_webhook_events").insert({ event_id: event.id, event_type: event.type });
    if (insertError?.code === "23505") {
      const { data: previous, error: previousError } = await admin.from("stripe_webhook_events").select("processed_at").eq("event_id", event.id).maybeSingle();
      if (previousError) throw previousError;
      // Eventos que falharam no vínculo continuam elegíveis para retry.
      if (previous?.processed_at) return Response.json({ received: true, duplicate: true });
    }
    if (insertError && insertError.code !== "23505") throw insertError;
    void inserted;

    const object = event.data?.object;
    const customerId = object?.customer || object?.customer_id;
    let subscription = object?.object === "subscription" ? object : null;

    if (event.type === "checkout.session.completed") {
      if (object?.mode === "subscription" && object.subscription) {
        subscription = typeof object.subscription === "string" ? await stripeRequest(`subscriptions/${object.subscription}`) : object.subscription;
        const userId = await findUserId(admin, object, customerId);
        if (!userId) {
          if (await hasRetainedBilling(admin, customerId)) return Response.json({ received: true, retained: true });
          throw Object.assign(new Error("Subscription user mapping unavailable."), { code: "USER_MAPPING_MISSING" });
        }
        await syncSubscription(admin, subscription, userId, customerId, event);
      }
    } else if (["customer.subscription.created", "customer.subscription.updated", "customer.subscription.deleted"].includes(event.type)) {
      const userId = await findUserId(admin, object, customerId);
      if (!userId) {
        if (await hasRetainedBilling(admin, customerId)) return Response.json({ received: true, retained: true });
        throw Object.assign(new Error("Subscription user mapping unavailable."), { code: "USER_MAPPING_MISSING" });
      }
      if (subscription) await syncSubscription(admin, subscription, userId, customerId, event);
    } else if (["invoice.paid", "invoice.payment_failed"].includes(event.type)) {
      const userId = await findUserId(admin, object, customerId);
      const subscriptionId = typeof object?.subscription === "string" ? object.subscription : object?.subscription?.id;
      if (userId && subscriptionId) {
        subscription = await stripeRequest(`subscriptions/${subscriptionId}`);
        await syncSubscription(admin, subscription, userId, customerId, event);
      } else if (subscriptionId) {
        if (await hasRetainedBilling(admin, customerId)) return Response.json({ received: true, retained: true });
        throw Object.assign(new Error("Subscription user mapping unavailable."), { code: "USER_MAPPING_MISSING" });
      }
    }

    await admin.from("stripe_webhook_events").update({ processed_at: new Date().toISOString() }).eq("event_id", event.id);
    return Response.json({ received: true });
  } catch (error: any) {
    console.error("Stripe webhook processing failed", {
      eventType: event?.type,
      code: error?.code,
    });
    return Response.json({ error: "Webhook não processado." }, { status: 500 });
  }
}
