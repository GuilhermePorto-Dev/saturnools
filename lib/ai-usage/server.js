const DAILY_LIMIT = 5;

export const AI_USAGE_LIMIT = DAILY_LIMIT;

export async function reserveAiUsage(supabase) {
  const { data, error } = await supabase.rpc("reserve_ai_usage");
  if (error) {
    const usageError = new Error("Não foi possível verificar o limite de uso da IA.");
    usageError.code = "AI_USAGE_CHECK_FAILED";
    usageError.cause = error;
    throw usageError;
  }

  const result = Array.isArray(data) ? data[0] : data;
  if (!result?.allowed || !result.reservation_id) {
    return {
      allowed: false,
      used: Number(result?.used_count ?? DAILY_LIMIT),
      remaining: 0,
    };
  }

  return {
    allowed: true,
    reservationId: result.reservation_id,
    used: Number(result.used_count ?? 0),
    remaining: Number(result.remaining_count ?? 0),
    limit: Number(result.daily_limit ?? 5),
  };
}

export async function commitAiUsage(supabase, reservationId) {
  const { data, error } = await supabase.rpc("commit_ai_usage", {
    p_reservation_id: reservationId,
  });
  if (error || !data) {
    const usageError = new Error("Não foi possível registrar o uso da IA.");
    usageError.code = "AI_USAGE_COMMIT_FAILED";
    usageError.cause = error;
    throw usageError;
  }
}

export async function releaseAiUsage(supabase, reservationId) {
  const { error } = await supabase.rpc("release_ai_usage", {
    p_reservation_id: reservationId,
  });
  if (error) {
    console.error("Failed to release AI usage reservation", error);
  }
}
