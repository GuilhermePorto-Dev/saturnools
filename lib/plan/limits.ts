import type { SupabaseClient } from "@supabase/supabase-js";

export type PlanLimits = { plan: "Free" | "Plus"; isPlus: boolean; favoritesLimit: number; aiDailyLimit: number; savedItemsLimit: number; ttsCharactersLimit: number };
export const FREE_TTS_CHARACTERS_LIMIT = 700;
export const PLUS_TTS_CHARACTERS_LIMIT = 1500;
export const FREE_PLAN_LIMITS: PlanLimits = { plan: "Free", isPlus: false, favoritesLimit: 5, aiDailyLimit: 5, savedItemsLimit: 5, ttsCharactersLimit: FREE_TTS_CHARACTERS_LIMIT };

export async function getPlanLimits(supabase: SupabaseClient): Promise<PlanLimits> {
  const { data, error } = await supabase.rpc("get_my_plan_limits");
  if (error) {
    const planError = new Error("Não foi possível consultar os limites do seu plano.");
    planError.name = "PlanLimitsError";
    (planError as Error & { cause?: unknown }).cause = error;
    throw planError;
  }
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) throw new Error("Não foi possível consultar os limites do seu plano.");
  return {
    plan: row?.is_plus ? "Plus" : "Free",
    isPlus: Boolean(row?.is_plus),
    favoritesLimit: Number(row?.favorites_limit ?? 5),
    aiDailyLimit: Number(row?.ai_daily_limit ?? 5),
    savedItemsLimit: Number(row?.saved_items_limit ?? 5),
    ttsCharactersLimit: row?.is_plus ? PLUS_TTS_CHARACTERS_LIMIT : FREE_TTS_CHARACTERS_LIMIT,
  };
}
