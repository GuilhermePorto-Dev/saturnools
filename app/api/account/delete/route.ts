import { createClient } from "@supabase/supabase-js";
import { getAuthenticatedSupabase } from "@/lib/supabase/server";
import { requireApiRateLimit } from "@/lib/security/rate-limit";

export async function POST(request: Request) {
  const authorization = request.headers.get("authorization");
  let user;
  try {
    const authenticated = await getAuthenticatedSupabase(authorization);
    user = authenticated.user;
    if (authenticated.client) await requireApiRateLimit(authenticated.client, "account-delete", 2, 3600);
  } catch (error) {
    if ((error as { code?: string })?.code === "RATE_LIMIT_REACHED") return Response.json({ error: "Muitas requisições. Tente novamente em instantes.", code: (error as { code?: string }).code }, { status: 429, headers: { "Retry-After": String((error as { retryAfter?: number }).retryAfter ?? 3600) } });
    console.error("Account deletion authentication failed", error);
    return Response.json({ error: "Não foi possível verificar sua sessão." }, { status: 503 });
  }
  if (!user) return Response.json({ error: "Não autenticado." }, { status: 401 });

  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!serviceRoleKey || !supabaseUrl) return Response.json({ error: "Exclusão de conta não configurada no servidor. Adicione SUPABASE_SERVICE_ROLE_KEY (ou SUPABASE_SECRET_KEY) ao ambiente." }, { status: 503 });

  const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: files, error: filesError } = await admin.storage.from("saved-items").list(user.id, { limit: 1000 });
  if (!filesError && files?.length) {
    const { error: removeFilesError } = await admin.storage.from("saved-items").remove(files.map((file) => `${user.id}/${file.name}`));
    if (removeFilesError) return Response.json({ error: "Não foi possível remover os arquivos salvos da conta." }, { status: 500 });
  }
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) return Response.json({ error: "Não foi possível excluir a conta." }, { status: 500 });
  return Response.json({ success: true });
}
