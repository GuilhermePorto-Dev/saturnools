export async function consumeApiRateLimit(supabase, route, maxRequests, windowSeconds) {
  const { data, error } = await supabase.rpc("consume_api_rate_limit", {
    p_route: route,
    p_max_requests: maxRequests,
    p_window_seconds: windowSeconds,
  });

  if (error) {
    const rateLimitError = new Error("Não foi possível verificar o limite de requisições.");
    rateLimitError.code = "RATE_LIMIT_CHECK_FAILED";
    rateLimitError.cause = error;
    throw rateLimitError;
  }

  const result = Array.isArray(data) ? data[0] : data;
  return {
    allowed: Boolean(result?.allowed),
    retryAfter: Number(result?.retry_after_seconds ?? windowSeconds),
  };
}

export async function requireApiRateLimit(supabase, route, maxRequests, windowSeconds) {
  const result = await consumeApiRateLimit(supabase, route, maxRequests, windowSeconds);
  if (!result.allowed) {
    const error = new Error("Limite de requisições atingido.");
    error.code = "RATE_LIMIT_REACHED";
    error.retryAfter = result.retryAfter;
    throw error;
  }
}
