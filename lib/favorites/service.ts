import { getSupabaseClient } from "../supabase/client";
import { FAVORITES_TABLE } from "./config";
import { getPlanLimits } from "../plan/limits";

export type Favorite = { id: string; tool_id: string; created_at: string };

export class FavoritesError extends Error {
  code: "NOT_CONFIGURED" | "NOT_AUTHENTICATED" | "LIMIT_REACHED" | "DATABASE";

  constructor(message: string, code: FavoritesError["code"]) {
    super(message);
    this.name = "FavoritesError";
    this.code = code;
  }
}

async function getSession() {
  const supabase = getSupabaseClient();
  if (!supabase) throw new FavoritesError("Configure o Supabase no arquivo .env.local.", "NOT_CONFIGURED");
  const { data, error } = await supabase.auth.getSession();
  if (error) {
    throw new FavoritesError("Não foi possível verificar sua sessão.", "DATABASE");
  }
  if (!data.session?.user) throw new FavoritesError("Faça login para favoritar", "NOT_AUTHENTICATED");
  return { supabase, user: data.session.user };
}

export async function listFavorites() {
  const { supabase, user } = await getSession();
  const { data, error } = await supabase.from(FAVORITES_TABLE).select("id, tool_id, created_at").eq("user_id", user.id).order("created_at", { ascending: false });
  if (error) {
    throw new FavoritesError("Não foi possível carregar seus favoritos.", "DATABASE");
  }
  return (data ?? []) as Favorite[];
}

export async function hasFavorite(toolId: string) {
  const favorites = await listFavorites();
  return favorites.some((favorite) => favorite.tool_id === toolId);
}

export async function addFavorite(toolId: string) {
  const { supabase, user } = await getSession();
  const { favoritesLimit } = await getPlanLimits(supabase);
  const { count, error: countError } = await supabase.from(FAVORITES_TABLE).select("id", { count: "exact", head: true }).eq("user_id", user.id);
  if (countError) {
    throw new FavoritesError("Não foi possível verificar o limite de favoritos.", "DATABASE");
  }
  if ((count ?? 0) >= favoritesLimit) throw new FavoritesError(`Você atingiu o limite de ${favoritesLimit} favoritos do seu plano.`, "LIMIT_REACHED");

  const { data, error } = await supabase.from(FAVORITES_TABLE).insert({ user_id: user.id, tool_id: toolId }).select("id, tool_id, created_at").single();
  if (error) {
    if (error.message.toLowerCase().includes("favorite_limit")) throw new FavoritesError(`Você atingiu o limite de ${favoritesLimit} favoritos do seu plano.`, "LIMIT_REACHED");
    if (error.code === "23505") return null;
    throw new FavoritesError("Não foi possível adicionar aos favoritos.", "DATABASE");
  }
  return data as Favorite;
}

export async function removeFavorite(toolId: string) {
  const { supabase } = await getSession();
  const { error } = await supabase.from(FAVORITES_TABLE).delete().eq("tool_id", toolId);
  if (error) {
    throw new FavoritesError("Não foi possível remover dos favoritos.", "DATABASE");
  }
}
