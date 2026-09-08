/* eslint-disable @typescript-eslint/no-explicit-any */
import { toIsoTimestamp } from "./server";

type SubscriptionEvent = { id?: string; created?: number };

export async function syncStripeSubscription(
  admin: any,
  subscription: any,
  userId: string,
  customerId?: string,
  event?: SubscriptionEvent,
  force = false,
) {
  const item = subscription?.items?.data?.[0];
  const { error } = await admin.rpc("sync_subscription", {
    p_user_id: userId,
    p_stripe_customer_id: customerId || subscription.customer,
    p_stripe_subscription_id: subscription.id,
    p_stripe_price_id: item?.price?.id || item?.price || null,
    p_status: subscription.status,
    p_current_period_start: toIsoTimestamp(subscription.current_period_start ?? item?.current_period_start),
    p_current_period_end: toIsoTimestamp(subscription.current_period_end ?? item?.current_period_end),
    p_cancel_at_period_end: Boolean(subscription.cancel_at_period_end),
    p_event_created: event?.created ?? null,
    p_event_id: event?.id ?? null,
    p_force: force,
  });
  if (error) throw error;
}
