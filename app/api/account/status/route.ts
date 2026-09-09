import { getAuthenticatedSupabase } from "@/lib/supabase/server";
import { getAccountLifecycle } from "@/lib/account/lifecycle";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { user } = await getAuthenticatedSupabase(request.headers.get("authorization"));
  if (!user) return Response.json({ error: "Autenticação necessária." }, { status: 401 });

  try {
    const lifecycle = await getAccountLifecycle(user.id);
    return Response.json({ lifecycle });
  } catch (error) {
    console.error("Account lifecycle lookup failed", error);
    return Response.json({ error: "Não foi possível consultar o estado da conta." }, { status: 503 });
  }
}
