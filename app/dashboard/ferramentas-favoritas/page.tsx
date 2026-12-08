"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, Heart, LoaderCircle, Trash2 } from "lucide-react";
import DashboardNavigation from "../../../components/DashboardNavigation";
import ToolIcon from "../../../components/ToolIcon";
import { getSupabaseClient } from "../../../lib/supabase/client";
import { FAVORITES_TABLE } from "../../../lib/favorites/config";
import { TOOL_CATALOG } from "../../../lib/favorites/catalog";
import styles from "./page.module.css";
import { getPlanLimits } from "../../../lib/plan/limits";

type FavoriteRecord = {
  id?: string;
  tool_id: string;
};

export default function FavoriteToolsPage() {
  const router = useRouter();
  const [favorites, setFavorites] = useState<FavoriteRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [removingSlug, setRemovingSlug] = useState("");
  const [message, setMessage] = useState("");
  const [isDatabaseReady, setIsDatabaseReady] = useState(true);
  const [favoritesLimit, setFavoritesLimit] = useState(5);

  useEffect(() => {
    let isMounted = true;
    const supabase = getSupabaseClient();

    async function loadFavorites() {
      if (!supabase) {
        if (isMounted) {
          setMessage("Configure o Supabase no arquivo .env.local para carregar seus favoritos.");
          setIsLoading(false);
        }
        return;
      }

      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      const user = sessionData.session?.user;
      if (sessionError || !user) {
        router.replace("/login");
        return;
      }
      setFavoritesLimit((await getPlanLimits(supabase)).favoritesLimit);

      const { data, error } = await supabase
        .from(FAVORITES_TABLE)
        .select("id, tool_id")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (!isMounted) return;
      if (error) {
        setIsDatabaseReady(false);
        setMessage("A área de favoritos ainda precisa ser ativada no banco de dados.");
      } else {
        setFavorites((data ?? []) as FavoriteRecord[]);
      }
      setIsLoading(false);
    }

    loadFavorites().catch(() => {
      if (!isMounted) return;
      setMessage("Não foi possível carregar seus favoritos. Tente novamente.");
      setIsLoading(false);
    });
    return () => {
      isMounted = false;
    };
  }, [router]);

  async function removeFavorite(slug: string) {
    const supabase = getSupabaseClient();
    if (!supabase || removingSlug) return;

    setRemovingSlug(slug);
    setMessage("");
    const { error } = await supabase.from(FAVORITES_TABLE).delete().eq("tool_id", slug);

    if (error) {
      setMessage("Não foi possível remover essa ferramenta dos favoritos.");
    } else {
      setFavorites((current) => current.filter((favorite) => favorite.tool_id !== slug));
    }
    setRemovingSlug("");
  }

  const favoriteItems = useMemo(() => favorites.map((favorite) => ({
    ...favorite,
    tool: TOOL_CATALOG[favorite.tool_id],
  })), [favorites]);
  const remaining = Math.max(favoritesLimit - favorites.length, 0);

  return (
    <main className={styles.page}>
      <DashboardNavigation>
        <div className={styles.body}>
          <div className={styles.intro}>
            <p className={styles.kicker}>Sua área</p>
            <h1>Ferramentas Favoritas</h1>
            <p className={styles.description}>Acesse rapidamente as ferramentas que fazem parte do seu fluxo.</p>
          </div>

          <section className={styles.counterCard} aria-label="Limite de ferramentas favoritas">
            <div>
              <span className={styles.counterLabel}>Favoritos salvos</span>
              <strong>{favorites.length}<small>/{favoritesLimit}</small></strong>
            </div>
            <div className={styles.counterTrack} aria-hidden="true"><span style={{ width: `${Math.min((favorites.length / favoritesLimit) * 100, 100)}%` }} /></div>
            <p>{remaining === 0 ? "Você atingiu o limite do seu plano." : `Você ainda pode salvar ${remaining} ferramenta${remaining === 1 ? "" : "s"}.`}</p>
          </section>

          {message && <p className={styles.message} role="status">{message}</p>}

          <section className={styles.listPanel} aria-labelledby="favorites-list-title">
            <div className={styles.listHeader}>
              <div><p className={styles.kicker}>Coleção pessoal</p><h2 id="favorites-list-title">Suas ferramentas</h2></div>
              <span className={styles.countBadge}>{favorites.length} {favorites.length === 1 ? "item" : "itens"}</span>
            </div>

            {isLoading ? (
              <div className={styles.loading}><LoaderCircle size={22} className={styles.spinner} aria-hidden="true" /> Carregando favoritos...</div>
            ) : favoriteItems.length === 0 ? (
              <div className={styles.emptyState}>
                <div className={styles.emptyIcon}><Heart size={25} aria-hidden="true" /></div>
                <h3>{isDatabaseReady ? "Você ainda não tem favoritos" : "Favoritos ainda não configurados"}</h3>
                <p>{isDatabaseReady ? "Marque a estrela nas suas ferramentas preferidas para encontrá-las aqui." : "Quando a tabela de favoritos estiver ativa, suas ferramentas aparecerão aqui automaticamente."}</p>
                <Link href="/#ferramentas" className={styles.primaryLink}>Explorar ferramentas <ArrowUpRight size={15} aria-hidden="true" /></Link>
              </div>
            ) : (
              <div className={styles.table} role="table" aria-label="Ferramentas favoritas">
                <div className={styles.tableHeader} role="row"><span role="columnheader">Ferramenta</span><span role="columnheader">Categoria</span><span role="columnheader">Ações</span></div>
                {favoriteItems.map(({ tool_id: slug, tool }) => tool ? (
                  <div className={styles.tableRow} role="row" key={slug}>
                    <div className={styles.toolName} role="cell"><span className={styles.toolIcon}><ToolIcon toolId={slug} size={16} /></span><strong>{tool.name}</strong></div>
                    <span className={styles.category} role="cell">{tool.category}</span>
                    <div className={styles.actions} role="cell">
                      <Link href={tool.href} className={styles.openLink}>Abrir <ArrowUpRight size={15} aria-hidden="true" /></Link>
                      <button type="button" className={styles.removeButton} onClick={() => removeFavorite(slug)} disabled={removingSlug === slug} aria-label={`Remover ${tool.name} dos favoritos`}>
                        {removingSlug === slug ? <LoaderCircle size={16} className={styles.spinner} aria-hidden="true" /> : <Trash2 size={16} aria-hidden="true" />}
                      </button>
                    </div>
                  </div>
                ) : null)}
              </div>
            )}
          </section>
        </div>
      </DashboardNavigation>
    </main>
  );
}
