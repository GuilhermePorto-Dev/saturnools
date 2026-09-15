import { createOpenAIResponse, createOpenAISpeech } from "@/lib/openai/server";
import { getAuthenticatedSupabase } from "@/lib/supabase/server";
import {
  AI_USAGE_LIMIT,
  commitAiUsage,
  releaseAiUsage,
  reserveAiUsage,
} from "@/lib/ai-usage/server";
import {
  buildCaptionInstruction,
  buildNameInstruction,
  buildPromptInstruction,
  MAX_GENERATOR_INPUT_CHARACTERS,
} from "@/lib/openai/instructions";
import { getPlanLimits } from "@/lib/plan/limits";
import { requireApiRateLimit } from "@/lib/security/rate-limit";
import { requireActiveAccount } from "@/lib/account/lifecycle";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const MAX_REQUEST_BODY_BYTES = 32 * 1024;

export async function POST(request) {
  let supabase;

  try {
    const authenticated = await getAuthenticatedSupabase(
      request.headers.get("authorization"),
    );
    supabase = authenticated.client;

    if (!supabase || !authenticated.user) {
      return Response.json(
        { error: "Você precisa estar autenticado para usar as ferramentas de IA.", code: "AUTH_REQUIRED" },
        { status: 401 },
      );
    }
    await requireActiveAccount(authenticated.user.id);
  } catch (error) {
    if (error?.code === "ACCOUNT_PENDING_DELETION") {
      return Response.json({ error: "Sua conta está bloqueada e programada para exclusão.", code: error.code }, { status: 423 });
    }
    if (error?.code === "SUPABASE_NOT_CONFIGURED") {
      return Response.json(
        { error: "A autenticação do Supabase não está configurada no servidor." },
        { status: 503 },
      );
    }

    console.error("Supabase authentication failed", error);
    return Response.json(
      { error: "Não foi possível validar sua sessão." },
      { status: 401 },
    );
  }

  let body;

  try {
    const contentLength = Number(request.headers.get("content-length") ?? 0);
    if (contentLength > MAX_REQUEST_BODY_BYTES) {
      return Response.json(
        { error: "A requisição excede o tamanho máximo permitido." },
        { status: 413 },
      );
    }

    const rawBody = await request.arrayBuffer();
    if (rawBody.byteLength > MAX_REQUEST_BODY_BYTES) {
      return Response.json(
        { error: "A requisição excede o tamanho máximo permitido." },
        { status: 413 },
      );
    }
    body = JSON.parse(new TextDecoder().decode(rawBody));
  } catch {
    return Response.json(
      { error: "O corpo da requisição deve ser um JSON válido." },
      { status: 400 },
    );
  }

  try {
    await requireApiRateLimit(supabase, "openai", 10, 60);
  } catch (error) {
    if (error?.code === "RATE_LIMIT_REACHED") {
      return Response.json(
        { error: "Muitas requisições. Tente novamente em instantes.", code: error.code },
        { status: 429, headers: { "Retry-After": String(error.retryAfter ?? 60) } },
      );
    }
    console.error("OpenAI rate limit check failed", error?.cause ?? error);
    return Response.json(
      { error: "Não foi possível verificar o limite de requisições." },
      { status: 503 },
    );
  }

  const isSpeechRequest = body?.type === "speech";
  let planLimits;
  try {
    planLimits = await getPlanLimits(supabase);
  } catch (error) {
    console.error("Plan limits lookup failed", {
      name: error instanceof Error ? error.name : "UnknownError",
      message: error instanceof Error ? error.message : "Unknown error",
    });
    return Response.json(
      { error: "Não foi possível consultar os limites do seu plano." },
      { status: 503 },
    );
  }

  if (!body || (isSpeechRequest && (typeof body.input !== "string" || !body.input.trim()))) {
    return Response.json(
      { error: "Informe um campo 'input' de texto." },
      { status: 400 },
    );
  }

  const allowedVoices = new Set([
    "alloy", "ash", "ballad", "coral", "echo", "fable", "nova", "onyx", "sage", "shimmer", "verse",
  ]);
  const allowedSpeechSpeeds = new Set([0.5, 0.75, 1, 1.25, 1.5, 1.75, 2]);

  if (isSpeechRequest && !allowedVoices.has(body.voice)) {
    return Response.json(
      { error: "Escolha uma voz válida para gerar o áudio." },
      { status: 400 },
    );
  }

  if (isSpeechRequest && !allowedSpeechSpeeds.has(body.speed ?? 1)) {
    return Response.json(
      { error: "Escolha uma velocidade válida para gerar o áudio." },
      { status: 400 },
    );
  }

  if (isSpeechRequest && body.input.length > planLimits.ttsCharactersLimit) {
    return Response.json(
      { error: `O texto para áudio deve ter no máximo ${planLimits.ttsCharactersLimit.toLocaleString("pt-BR")} caracteres.` },
      { status: 400 },
    );
  }

  let aiInput = body.input;

  if (!isSpeechRequest) {
    if (body.tool === "gerador-de-prompts") {
      aiInput = buildPromptInstruction(body);
    } else if (body.tool === "gerador-de-legendas") {
      aiInput = buildCaptionInstruction(body);
    } else if (body.tool === "gerador-de-nomes") {
      aiInput = buildNameInstruction(body);
    } else {
      return Response.json(
        { error: "Ferramenta de IA inválida." },
        { status: 400 },
      );
    }

    if (!aiInput) {
      return Response.json(
        { error: `Verifique os dados enviados e respeite o limite de ${MAX_GENERATOR_INPUT_CHARACTERS.toLocaleString("pt-BR")} caracteres.` },
        { status: 400 },
      );
    }
  }

  let reservation;

  try {
    reservation = await reserveAiUsage(supabase);
    if (!reservation.allowed) {
      return Response.json(
        {
          error: `Você atingiu seu limite de gerações de IA por hoje. Tente novamente amanhã.`,
          code: "AI_USAGE_LIMIT_REACHED",
          usage: { used: reservation.used, limit: reservation.limit ?? AI_USAGE_LIMIT, remaining: 0 },
        },
        { status: 429 },
      );
    }

    if (isSpeechRequest) {
      const audio = await createOpenAISpeech({ input: body.input.trim(), voice: body.voice, speed: body.speed ?? 1 });
      await commitAiUsage(supabase, reservation.reservationId);

      return new Response(audio, {
        headers: {
          "Content-Type": "audio/mpeg",
          "Content-Disposition": 'inline; filename="saturnools-texto-voz.mp3"',
          "Cache-Control": "no-store",
          "X-AI-Usage": JSON.stringify({
            used: reservation.used + 1,
            limit: reservation.limit ?? AI_USAGE_LIMIT,
            remaining: reservation.remaining,
          }),
        },
      });
    }

    const response = await createOpenAIResponse({ input: aiInput });

    if (typeof response.output_text !== "string" || !response.output_text.trim()) {
      const invalidResponseError = new Error("OpenAI returned an invalid response.");
      invalidResponseError.code = "OPENAI_INVALID_RESPONSE";
      throw invalidResponseError;
    }

    await commitAiUsage(supabase, reservation.reservationId);

    return Response.json({
      id: response.id,
      output: response.output_text,
      usage: {
        used: reservation.used + 1,
        limit: reservation.limit ?? AI_USAGE_LIMIT,
        remaining: reservation.remaining,
      },
    });
  } catch (error) {
    if (reservation?.reservationId && error?.code !== "AI_USAGE_COMMIT_FAILED") {
      await releaseAiUsage(supabase, reservation.reservationId);
    }

    if (error?.code === "AI_USAGE_CHECK_FAILED") {
      console.error("AI usage check failed", error.cause ?? error);
      return Response.json(
        { error: "Não foi possível verificar seu limite de uso da IA." },
        { status: 503 },
      );
    }

    if (error?.code === "OPENAI_NOT_CONFIGURED") {
      return Response.json(
        { error: "A integração com a OpenAI não está configurada no servidor." },
        { status: 503 },
      );
    }

    console.error("OpenAI request failed", {
      name: error instanceof Error ? error.name : "UnknownError",
      message: error instanceof Error ? error.message : "Unknown error",
    });

    return Response.json(
      { error: "Não foi possível concluir a solicitação à OpenAI." },
      { status: 502 },
    );
  }
}
