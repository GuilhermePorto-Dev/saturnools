import "server-only";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

export async function ensureStripePriceConfig() {
  const priceId = process.env.STRIPE_PLUS_PRICE_ID;
  if (!priceId) {
    throw Object.assign(new Error("Stripe Plus price is not configured."), {
      code: "STRIPE_PRICE_NOT_CONFIGURED",
    });
  }

  const admin = getSupabaseAdmin();
  const { error } = await admin.from("billing_config").upsert(
    { id: true, plus_price_id: priceId },
    { onConflict: "id" },
  );
  if (error) throw error;
}
