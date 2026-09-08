import { getSupabaseClient } from "../supabase/client";
import { SAVED_ITEMS_BUCKET, SAVED_ITEMS_TABLE, type SavedItemInput } from "./config";
import { getPlanLimits } from "../plan/limits";

export class SavedItemsError extends Error {
  code: "NOT_CONFIGURED" | "NOT_AUTHENTICATED" | "LIMIT_REACHED" | "DATABASE" | "STORAGE";

  constructor(message: string, code: SavedItemsError["code"]) {
    super(message);
    this.name = "SavedItemsError";
    this.code = code;
  }
}

async function getSession() {
  const supabase = getSupabaseClient();
  if (!supabase) throw new SavedItemsError("Configure o Supabase no arquivo .env.local.", "NOT_CONFIGURED");
  const { data, error } = await supabase.auth.getSession();
  if (error) throw new SavedItemsError("Não foi possível verificar sua sessão.", "DATABASE");
  if (!data.session?.user) throw new SavedItemsError("Faça login para salvar resultados.", "NOT_AUTHENTICATED");
  return { supabase, user: data.session.user };
}

export async function getSavedItemStatus(input: Pick<SavedItemInput, "toolId" | "type" | "content"> | null | undefined) {
  if (!input?.toolId || input.type !== "text" || typeof input.content !== "string") return false;
  const supabase = getSupabaseClient();
  if (!supabase) return false;
  const { data: session } = await supabase.auth.getSession();
  if (!session.session?.user) return false;
  const { data, error } = await supabase.from(SAVED_ITEMS_TABLE).select("id")
    .eq("user_id", session.session.user.id).eq("tool_id", input.toolId)
    .eq("type", input.type).eq("content", input.content).limit(1);
  return !error && Boolean(data?.length);
}

export async function saveItem(input: SavedItemInput) {
  const { supabase, user } = await getSession();
  const { savedItemsLimit } = await getPlanLimits(supabase);
  const { count, error: countError } = await supabase.from(SAVED_ITEMS_TABLE).select("id", { count: "exact", head: true }).eq("user_id", user.id);
  const limitReached = (count ?? 0) >= savedItemsLimit;
  // A contagem é uma otimização para feedback rápido. O trigger no banco é
  // a autoridade e continua protegendo o limite mesmo se esta consulta falhar.
  if (!countError && limitReached) throw new SavedItemsError(`Você atingiu o limite de ${savedItemsLimit} itens salvos do seu plano.`, "LIMIT_REACHED");
  if (limitReached) throw new SavedItemsError(`Você atingiu o limite de ${savedItemsLimit} itens salvos do seu plano.`, "LIMIT_REACHED");

  let filePath: string | null = null;
  if (input.file) {
    const file = typeof input.file === "string" ? await fetch(input.file).then((response) => response.blob()) : input.file;
    const safeName = (input.fileName || "arquivo").replace(/[^a-zA-Z0-9._-]/g, "-").slice(-80);
    filePath = `${user.id}/${crypto.randomUUID()}-${safeName}`;
    const { error } = await supabase.storage.from(SAVED_ITEMS_BUCKET).upload(filePath, file, { contentType: file.type || undefined, upsert: false });
    if (error) throw new SavedItemsError("Não foi possível guardar o arquivo no Storage.", "STORAGE");
  }

  const { data, error } = await supabase.from(SAVED_ITEMS_TABLE).insert({
    user_id: user.id,
    title: input.name,
    name: input.name,
    content: input.content ?? null,
    tool_slug: input.toolId,
    tool_id: input.toolId,
    category: input.category ?? null,
    type: input.type,
    file_path: filePath,
    metadata: input.metadata ?? {},
  }).select("id, name, title, tool_id, tool_slug, type, content, file_path, metadata, category, created_at").single();
  if (error) {
    if (filePath) await supabase.storage.from(SAVED_ITEMS_BUCKET).remove([filePath]);
    if (error.message.toLowerCase().includes("saved_items_limit")) throw new SavedItemsError(`Você atingiu o limite de ${savedItemsLimit} itens salvos do seu plano.`, "LIMIT_REACHED");
    if (error.code === "42501") throw new SavedItemsError("O Supabase não autorizou a criação do item salvo. Verifique as permissões da tabela para usuários autenticados.", "DATABASE");
    if (error.code === "PGRST205" || error.code === "42P01") throw new SavedItemsError("A tabela de itens salvos não está disponível no projeto Supabase usado pela aplicação.", "DATABASE");
    throw new SavedItemsError("Não foi possível salvar este resultado.", "DATABASE");
  }
  return data;
}

export async function deleteSavedItem(item: { id: string; file_path?: string | null }) {
  const { supabase, user } = await getSession();
  if (item.file_path && !item.file_path.startsWith(`${user.id}/`)) throw new SavedItemsError("Arquivo inválido.", "STORAGE");
  if (item.file_path) {
    const { error } = await supabase.storage.from(SAVED_ITEMS_BUCKET).remove([item.file_path]);
    if (error) throw new SavedItemsError("Não foi possível remover o arquivo salvo.", "STORAGE");
  }
  const { error } = await supabase.from(SAVED_ITEMS_TABLE).delete().eq("id", item.id).eq("user_id", user.id);
  if (error) throw new SavedItemsError("Não foi possível excluir este item.", "DATABASE");
}

export async function createSavedItemUrl(filePath: string) {
  const { supabase, user } = await getSession();
  if (!filePath.startsWith(`${user.id}/`)) throw new SavedItemsError("Arquivo inválido.", "STORAGE");
  const { data, error } = await supabase.storage.from(SAVED_ITEMS_BUCKET).createSignedUrl(filePath, 3600);
  if (error || !data?.signedUrl) throw new SavedItemsError("Não foi possível abrir este arquivo.", "STORAGE");
  return data.signedUrl;
}

export async function renameSavedItem(itemId: string, name: string) {
  const trimmedName = name.trim();
  if (!trimmedName) throw new SavedItemsError("Informe um nome para o item.", "DATABASE");
  const { supabase, user } = await getSession();
  const { data, error } = await supabase.from(SAVED_ITEMS_TABLE)
    .update({ name: trimmedName, title: trimmedName })
    .eq("id", itemId).eq("user_id", user.id)
    .select("id, name, title").single();
  if (error || !data) throw new SavedItemsError("Não foi possível renomear este item.", "DATABASE");
  return data as { id: string; name: string; title: string };
}
