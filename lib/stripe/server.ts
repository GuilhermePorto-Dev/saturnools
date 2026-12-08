/* eslint-disable @typescript-eslint/no-explicit-any */
import "server-only";
import Stripe from "stripe";

type StripeResponse = Record<string, any>;

function getStripeSecret() {
  const secret = process.env.STRIPE_SECRET_KEY;
  if (!secret) {
    throw Object.assign(new Error("Stripe is not configured."), { code: "STRIPE_NOT_CONFIGURED" });
  }
  return secret;
}

export function getStripeClient() {
  return new Stripe(getStripeSecret());
}

export async function stripeRequest(path: string, method = "GET", params?: URLSearchParams) {
  const response = await fetch(`https://api.stripe.com/v1/${path}`, {
    method,
    headers: { Authorization: `Bearer ${getStripeSecret()}`, ...(params ? { "Content-Type": "application/x-www-form-urlencoded" } : {}) },
    body: params,
    cache: "no-store",
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw Object.assign(new Error(data?.error?.message || "Stripe request failed."), { code: data?.error?.code || "STRIPE_REQUEST_FAILED" });
  }
  return data as StripeResponse;
}

export function verifyStripeSignature(payload: string, signature: string | null) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret || !signature) return false;
  try {
    // O SDK trata corretamente múltiplos v1 durante a rotação do segredo,
    // além de aplicar a tolerância de timestamp e comparação segura.
    getStripeClient().webhooks.constructEvent(payload, signature, secret);
    return true;
  } catch {
    return false;
  }
}

export function toIsoTimestamp(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? new Date(value * 1000).toISOString() : null;
}
