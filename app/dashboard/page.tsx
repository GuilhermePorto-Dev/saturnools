"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ChevronRight,
  Clock3,
  Heart,
  Sparkles,
  Star,
} from "lucide-react";
import { getSupabaseClient } from "../../lib/supabase/client";
import { FAVORITES_TABLE } from "../../lib/favorites/config";
import { TOOL_CATALOG } from "../../lib/favorites/catalog";
import { SAVED_ITEMS_TABLE, type SavedItemType } from "../../lib/saved-items/config";
import { createSavedItemUrl } from "../../lib/saved-items/service";
import DashboardNavigation from "../../components/DashboardNavigation";
import ToolIcon from "../../components/ToolIcon";
import styles from "./page.module.css";
import { getPlanLimits } from "../../lib/plan/limits";

const DAILY_AI_LIMIT = 5;
type DashboardState = {
  name: string;
  email: string;
  plan: string;
  aiUsed: number;
  favorites: string[];
  saved: SavedPreview[];
  savedCount: number;
};
type SavedPreview = { id: string; name: string; content: string | null; type: SavedItemType; file_path: string | null; previewUrl?: string };

const initialState: DashboardState = {
  name: "",
  email: "",
  plan: "Free",
  aiUsed: 0,
  favorites: [],
  saved: [],
  savedCount: 0,
};

function parseAiUsage(usage: { used_count?: unknown; daily_limit?: unknown } | null | undefined) {
  const dailyLimit = Math.max(Number(usage?.daily_limit ?? DAILY_AI_LIMIT), 1);
  const usedCount = Math.max(Number(usage?.used_count ?? 0), 0);
  return { dailyLimit, usedCount };
}

function displayName(user: { email?: string; user_metadata?: Record<string, unknown> }) {
  const metadataName = user.user_metadata?.name;
  if (typeof metadataName === "string" && metadataName.trim()) return metadataName.trim().split(" ")[0];
  return user.email?.split("@")[0] || "usuário";
}

export default function DashboardPage() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [message, setMessage] = useState("");
  const [data, setData] = useState(initialState);
  const [aiLimit, setAiLimit] = useState(DAILY_AI_LIMIT);
  const [favoritesLimit, setFavoritesLimit] = useState(5);
  const [savedLimit, setSavedLimit] = useState(5);

  useEffect(() => {
    let isMounted = true;
    const supabase = getSupabaseClient();

    async function loadDashboard() {
      if (!supabase) {
        if (!isMounted) return;
        setMessage("Configure o Supabase no arquivo .env.local para acessar sua dashboard.");
        setIsLoading(false);
        return;
      }

      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      const user = sessionData.session?.user;

      if (sessionError || !user) {
        router.replace("/login");
        return;
      }
      const planLimits = await getPlanLimits(supabase);
      if (isMounted) { setFavoritesLimit(planLimits.favoritesLimit); setSavedLimit(planLimits.savedItemsLimit); }

      const [{ data: usageData, error: usageError }, { data: favoriteData, error: favoriteError }, { data: savedRows, count: savedCount, error: savedError }] = await Promise.all([
        supabase.rpc("get_ai_usage"),
        supabase.from(FAVORITES_TABLE).select("tool_id").eq("user_id", user.id).order("created_at", { ascending: false }),
        supabase.from(SAVED_ITEMS_TABLE).select("id, name, content, type, file_path", { count: "exact" }).eq("user_id", user.id).order("created_at", { ascending: false }).limit(3),
      ]);
      const usage = Array.isArray(usageData) ? usageData[0] : usageData;
      const { dailyLimit, usedCount } = parseAiUsage(usage);

      if (!isMounted) return;

      if (!usageError) setAiLimit(dailyLimit);
      const saved = savedError ? [] : await Promise.all(((savedRows ?? []) as SavedPreview[]).map(async (item) => item.file_path ? { ...item, previewUrl: await createSavedItemUrl(item.file_path).catch(() => "") } : item));
      setData({
        name: displayName(user),
        email: user.email ?? "",
        plan: planLimits.plan,
        aiUsed: usageError ? 0 : usedCount,
        favorites: favoriteError ? [] : (favoriteData ?? []).map((favorite) => favorite.tool_id),
        saved,
        savedCount: savedError ? 0 : savedCount ?? 0,
      });
      if (usageError) setMessage("Não foi possível atualizar o uso da IA agora.");
      else if (favoriteError) setMessage("Não foi possível carregar seus favoritos agora.");
      setIsLoading(false);
    }

    loadDashboard().catch(() => {
      if (!isMounted) return;
      setLoadFailed(true);
      setIsLoading(false);
    });
    return () => {
      isMounted = false;
    };
  }, [router]);

  useEffect(() => {
    let isMounted = true;

    async function refreshUsage() {
      const supabase = getSupabaseClient();
      if (!supabase) return;
      const { data: sessionData } = await supabase.auth.getSession();
      if (!sessionData.session?.user) return;
      const { data: usageData, error } = await supabase.rpc("get_ai_usage");
      const usage = Array.isArray(usageData) ? usageData[0] : usageData;
      if (!isMounted || error) return;
      const { dailyLimit, usedCount } = parseAiUsage(usage);
      setAiLimit(dailyLimit);
      setData((current) => ({ ...current, aiUsed: usedCount }));
      setMessage("");
    }

    const refreshWhenActive = () => { void refreshUsage(); };
    const usageRefreshInterval = window.setInterval(refreshWhenActive, 5000);
    window.addEventListener("focus", refreshWhenActive);
    window.addEventListener("visibilitychange", refreshWhenActive);
    window.addEventListener("saturnools:ai-usage-updated", refreshWhenActive);
    window.addEventListener("storage", refreshWhenActive);
    return () => {
      isMounted = false;
      window.clearInterval(usageRefreshInterval);
      window.removeEventListener("focus", refreshWhenActive);
      window.removeEventListener("visibilitychange", refreshWhenActive);
      window.removeEventListener("saturnools:ai-usage-updated", refreshWhenActive);
      window.removeEventListener("storage", refreshWhenActive);
    };
  }, []);

  const favoritesRemaining = Math.max(favoritesLimit - data.favorites.length, 0);
  const aiRemaining = Math.max(aiLimit - data.aiUsed, 0);

  return (
    <main className={styles.page}>
      <DashboardNavigation>
        <div className={styles.dashboardBody}>
          {isLoading ? (
            <div className={styles.skeleton} role="status" aria-label="Carregando sua visão geral">
              <span className={styles.skeletonTitle} />
              <div className={styles.summaryGrid}><span /><span /><span /></div>
              <div className={styles.sectionsGrid}><span /><span /></div>
            </div>
          ) : loadFailed ? (
            <div className={styles.loadError} role="alert">
              <h1>Não foi possível carregar sua dashboard</h1>
              <p>Verifique sua conexão e tente novamente.</p>
              <button type="button" onClick={() => window.location.reload()}>Tentar novamente</button>
            </div>
          ) : (
            <>
              <div className={styles.intro}>
                <p className={styles.greeting}>Olá, {data.name}!</p>
                <h1>Visão Geral</h1>
                <p className={styles.subtitle}>Tenha suas ferramentas mais importantes sempre por perto.</p>
              </div>

              {message && <p className={styles.message} role="status">{message}</p>}

              <section className={styles.summaryGrid} aria-label="Resumo da conta">
                <article className={styles.summaryCard}>
                  <div className={styles.cardIcon}><Sparkles size={18} aria-hidden="true" /></div>
                  <p>Uso de IA <span>hoje</span></p>
                  <strong>{data.aiUsed}<small>/{aiLimit}</small></strong>
                  <div className={styles.progress}><span style={{ width: `${Math.min((data.aiUsed / aiLimit) * 100, 100)}%` }} /></div>
                  <small className={styles.cardHint}>{aiRemaining} uso{aiRemaining === 1 ? "" : "s"} restante{aiRemaining === 1 ? "" : "s"}</small>
                </article>

                <article className={styles.summaryCard}>
                  <div className={styles.cardIcon}><Heart size={18} aria-hidden="true" /></div>
                  <p>Ferramentas favoritas</p>
                  <strong>{data.favorites.length}<small>/{favoritesLimit}</small></strong>
                  <small className={styles.cardHint}>{favoritesRemaining} {favoritesRemaining === 1 ? "espaço disponível" : "espaços disponíveis"}</small>
                </article>

                <article className={styles.summaryCard}>
                  <div className={styles.cardIcon}><Star size={18} aria-hidden="true" /></div>
                  <p>Plano atual</p>
                  <strong className={styles.plan}>{data.plan}</strong>
                  <small className={styles.cardHint}>{data.plan === "Plus" ? "Limites ampliados" : "Plano essencial"}</small>
                </article>
              </section>

              <div className={styles.sectionsGrid}>
                <section className={styles.panel} aria-labelledby="favorites-title">
                  <div className={styles.panelHeader}>
                    <div><p className={styles.kicker}>Acesso rápido</p><h2 id="favorites-title">Ferramentas Favoritas</h2></div>
                    <Link href="/dashboard/ferramentas-favoritas" className={styles.textLink}>Ver todas <ChevronRight size={16} aria-hidden="true" /></Link>
                  </div>
                  {data.favorites.length === 0 ? (
                    <div className={styles.emptyState}><Heart size={27} aria-hidden="true" /><h3>Nenhuma favorita ainda</h3><p>Quando você favoritar uma ferramenta, ela aparecerá aqui.</p><Link href="/#ferramentas" className={styles.primaryLink}>Explorar ferramentas</Link></div>
                  ) : <div className={styles.favoriteQuickList}>{data.favorites.slice(0, 3).map((favorite) => <Link key={favorite} href={TOOL_CATALOG[favorite]?.href ?? "/dashboard/ferramentas-favoritas"} className={styles.favoriteCard}><span className={styles.favoriteIcon}><ToolIcon toolId={favorite} size={16} /></span><span>{TOOL_CATALOG[favorite]?.name ?? favorite}</span><ChevronRight size={15} aria-hidden="true" /></Link>)}</div>}
                  <p className={styles.limitNote}><Heart size={15} aria-hidden="true" /> {favoritesRemaining === 0 ? "Você atingiu o limite do seu plano." : `Você ainda pode adicionar ${favoritesRemaining} ferramenta${favoritesRemaining === 1 ? "" : "s"}.`}</p>
                </section>

                <section className={styles.panel} aria-labelledby="saved-title">
                  <div className={styles.panelHeader}>
                    <div><p className={styles.kicker}>Sua biblioteca</p><h2 id="saved-title">Salvos</h2></div>
                    <Link href="/dashboard/salvos" className={styles.textLink}>Ver todos <ChevronRight size={16} aria-hidden="true" /></Link>
                  </div>
                  {data.saved.length === 0 ? (
                    <div className={styles.emptyState}><Clock3 size={27} aria-hidden="true" /><h3>Seu espaço está vazio</h3><p>Itens que você salvar nas ferramentas ficarão disponíveis nesta área.</p><Link href="/#ferramentas" className={styles.primaryLink}>Encontrar uma ferramenta</Link></div>
                  ) : <><div className={styles.savedPreviewGrid}>{data.saved.map((item) => <Link key={item.id} href="/dashboard/salvos" className={styles.savedPreview} aria-label={`Abrir salvo ${item.name}`}>{item.previewUrl && (item.type === "image" || item.type === "qr_code") ? <img src={item.previewUrl} alt="" /> : <span className={styles.savedPreviewText}>{item.content?.slice(0, 90) || (item.type === "audio" ? "Áudio salvo" : "Arquivo salvo")}</span>}<strong>{item.name}</strong></Link>)}</div><p className={styles.savedCount}>{data.savedCount} de {savedLimit} salvos</p></>}
                </section>
              </div>
            </>
          )}
        </div>
      </DashboardNavigation>
    </main>
  );
}
