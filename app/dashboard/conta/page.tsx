"use client";

import { FormEvent, useEffect, useState } from "react";
import { Check, CircleUserRound, LoaderCircle, LockKeyhole, Moon, Palette, Save, Sparkles, Sun, Trash2 } from "lucide-react";
import DashboardNavigation from "../../../components/DashboardNavigation";
import { getSupabaseClient } from "../../../lib/supabase/client";
import { useRouter } from "next/navigation";
import styles from "./page.module.css";
import { getPlanLimits } from "../../../lib/plan/limits";

type Theme = "dark" | "light";

type AccountData = { name: string; email: string; createdAt: string; plan: string; aiUsed: number; savedCount: number };
type SubscriptionData = { status?: string; cancel_at_period_end?: boolean; current_period_end?: string | null };

export default function AccountPage() {
  const [account, setAccount] = useState<AccountData | null>(null);
  const [name, setName] = useState("");
  const router = useRouter();
  const [theme, setTheme] = useState<Theme>(() => {
    if (typeof window === "undefined") return "dark";
    const savedTheme = window.localStorage.getItem("saturnools-theme");
    return savedTheme === "light" ? "light" : "dark";
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<"success" | "error">("success");
  const [limits, setLimits] = useState({ ai: 5, saved: 5 });
  const [subscription, setSubscription] = useState<SubscriptionData | null>(null);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [isSubscriptionActionLoading, setIsSubscriptionActionLoading] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.saturnoolsTheme = theme;
    window.localStorage.setItem("saturnools-theme", theme);
  }, [theme]);

  useEffect(() => {
    let isMounted = true;
    const supabase = getSupabaseClient();

    async function loadAccount() {
      if (!supabase) {
        if (isMounted) { setMessageType("error"); setMessage("Configure o Supabase no arquivo .env.local para acessar sua conta."); setIsLoading(false); }
        return;
      }
      const { data: sessionData } = await supabase.auth.getSession();
      const session = sessionData.session;
      const user = session?.user;
      if (!session || !user) { router.replace("/login"); return; }
      const planLimits = await getPlanLimits(supabase);
      if (isMounted) setLimits({ ai: planLimits.aiDailyLimit, saved: planLimits.savedItemsLimit });

      const statusResponse = await fetch("/api/stripe/status", { headers: { Authorization: `Bearer ${session.access_token}` } });
      const statusData = await statusResponse.json().catch(() => null);
      if (isMounted && statusResponse.ok) setSubscription(statusData?.subscription ?? null);

      const [{ data: usageData }, { count: savedCount }] = await Promise.all([
        supabase.rpc("get_ai_usage"),
        supabase.from("user_saved_items").select("id", { count: "exact", head: true }).eq("user_id", user.id),
      ]);
      const usage = Array.isArray(usageData) ? usageData[0] : usageData;
      const metadataName = typeof user.user_metadata?.name === "string" ? user.user_metadata.name.trim() : "";
      const nextAccount = {
        name: metadataName || user.email?.split("@")[0] || "Usuário",
        email: user.email ?? "",
        createdAt: user.created_at,
        plan: planLimits.plan,
        aiUsed: Math.min(Number(usage?.used_count ?? 0), planLimits.aiDailyLimit),
        savedCount: savedCount ?? 0,
      };
      if (isMounted) { setAccount(nextAccount); setName(nextAccount.name); setIsLoading(false); }
    }

    loadAccount().catch(() => {
      if (!isMounted) return;
      setMessageType("error");
      setMessage("Não foi possível carregar sua conta. Atualize a página para tentar novamente.");
      setIsLoading(false);
    });
    return () => { isMounted = false; };
  }, [router]);

  function showMessage(text: string, type: "success" | "error" = "success") { setMessage(text); setMessageType(type); }

  function formatPeriodEnd(value?: string | null) {
    if (!value) return "o fim do período atual";
    return new Intl.DateTimeFormat("pt-BR", { dateStyle: "long" }).format(new Date(value));
  }

  async function openBillingPortal() {
    if (isSubscriptionActionLoading) return;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    const { data } = await supabase.auth.getSession();
    if (!data.session?.access_token) { showMessage("Sua sessão expirou. Entre novamente para continuar.", "error"); return; }
    setIsSubscriptionActionLoading(true); setMessage("");
    try {
      const response = await fetch("/api/stripe/portal", { method: "POST", headers: { Authorization: `Bearer ${data.session.access_token}` } });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error || "Não foi possível abrir o gerenciamento da assinatura.");
      window.location.assign(result.url);
    } catch (error) { showMessage(error instanceof Error ? error.message : "Não foi possível abrir o gerenciamento da assinatura.", "error"); setIsSubscriptionActionLoading(false); }
  }

  async function cancelSubscription() {
    if (isSubscriptionActionLoading) return;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    const { data } = await supabase.auth.getSession();
    if (!data.session?.access_token) { showMessage("Sua sessão expirou. Entre novamente para continuar.", "error"); return; }
    setIsSubscriptionActionLoading(true); setMessage("");
    try {
      const response = await fetch("/api/stripe/cancel", { method: "POST", headers: { Authorization: `Bearer ${data.session.access_token}` } });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error || "Não foi possível agendar o cancelamento.");
      setSubscription(result.subscription); setShowCancelModal(false);
      showMessage(`Cancelamento agendado. Seu plano Plus permanece ativo até ${formatPeriodEnd(result.subscription?.current_period_end)}.`);
    } catch (error) { showMessage(error instanceof Error ? error.message : "Não foi possível agendar o cancelamento.", "error"); }
    finally { setIsSubscriptionActionLoading(false); }
  }

  async function reactivateSubscription() {
    if (isSubscriptionActionLoading) return;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    const { data } = await supabase.auth.getSession();
    if (!data.session?.access_token) { showMessage("Sua sessão expirou. Entre novamente para continuar.", "error"); return; }
    setIsSubscriptionActionLoading(true); setMessage("");
    try {
      const response = await fetch("/api/stripe/reactivate", { method: "POST", headers: { Authorization: `Bearer ${data.session.access_token}` } });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error || "Não foi possível reativar a assinatura.");
      setSubscription(result.subscription);
      showMessage("Assinatura reativada. Seu plano Plus continua ativo.");
    } catch (error) { showMessage(error instanceof Error ? error.message : "Não foi possível reativar a assinatura.", "error"); }
    finally { setIsSubscriptionActionLoading(false); }
  }

  async function saveName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextName = name.trim();
    if (!nextName) { showMessage("Informe um nome válido.", "error"); return; }
    const supabase = getSupabaseClient();
    if (!supabase || isSaving) return;
    setIsSaving(true); setMessage("");
    const { data, error } = await supabase.auth.updateUser({ data: { name: nextName } });
    if (error) showMessage("Não foi possível atualizar seu nome.", "error");
    else { setAccount((current) => current ? { ...current, name: typeof data.user?.user_metadata?.name === "string" ? data.user.user_metadata.name : nextName } : current); showMessage("Nome atualizado com sucesso."); }
    setIsSaving(false);
  }

  async function resetPassword() {
    const supabase = getSupabaseClient();
    if (!supabase || !account?.email || isResetting) return;
    setIsResetting(true); setMessage("");
    const { error } = await supabase.auth.resetPasswordForEmail(account.email, { redirectTo: `${window.location.origin}/alterar-senha` });
    if (error) showMessage("Não foi possível enviar o e-mail de redefinição.", "error");
    else showMessage("Enviamos um link de redefinição para seu e-mail.");
    setIsResetting(false);
  }

  async function deleteAccount() {
    if (!window.confirm("Sua conta será bloqueada imediatamente e excluída definitivamente após 30 dias. Durante esse período você poderá reativá-la. Deseja continuar?")) return;
    const supabase = getSupabaseClient();
    if (!supabase || isDeleting) return;
    const { data: sessionData } = await supabase.auth.getSession();
    const accessToken = sessionData.session?.access_token;
    if (!accessToken) { showMessage("Sua sessão expirou. Entre novamente para continuar.", "error"); return; }
    setIsDeleting(true); setMessage("");
    try {
      const response = await fetch("/api/account/delete", { method: "POST", headers: { Authorization: `Bearer ${accessToken}` } });
      const result = await response.json().catch(() => null);
      if (!response.ok) showMessage(result?.error || "Não foi possível excluir sua conta agora.", "error");
      else { await supabase.auth.signOut(); router.replace("/login"); return; }
    } catch {
      showMessage("Não foi possível conectar ao servidor para excluir sua conta.", "error");
    }
    setIsDeleting(false);
  }

  const aiRemaining = Math.max(limits.ai - (account?.aiUsed ?? 0), 0);
  const savedRemaining = Math.max(limits.saved - (account?.savedCount ?? 0), 0);

  return <main className={`${styles.page} ${theme === "light" ? styles.light : ""}`}><DashboardNavigation><div className={styles.body}>
    {isLoading ? <div className={styles.loading}><LoaderCircle size={22} className={styles.spinner} aria-hidden="true" /> Carregando sua conta...</div> : !account ? message && <p className={`${styles.message} ${styles.error}`} role="alert">{message}</p> : <>
      <div className={styles.intro}><p className={styles.kicker}>Configurações</p><h1>Conta</h1><p className={styles.description}>Gerencie seus dados, segurança, plano e preferências.</p></div>
      {message && <p className={`${styles.message} ${messageType === "error" ? styles.error : ""}`} role="status">{message}</p>}

      <section className={styles.section} aria-labelledby="profile-title"><div className={styles.sectionHeading}><div className={styles.sectionIcon}><CircleUserRound size={19} aria-hidden="true" /></div><div><h2 id="profile-title">Perfil</h2><p>Suas informações básicas da conta.</p></div></div><form className={styles.profileForm} onSubmit={saveName}><div className={styles.fields}><label htmlFor="account-name">Nome<input id="account-name" value={name} onChange={(event) => setName(event.target.value)} /></label><label>E-mail<input value={account.email} readOnly aria-readonly="true" /></label><label>Data de criação<input value={new Intl.DateTimeFormat("pt-BR", { dateStyle: "long" }).format(new Date(account.createdAt))} readOnly aria-readonly="true" /></label></div><button type="submit" className={styles.saveButton} disabled={isSaving}>{isSaving ? <LoaderCircle size={16} className={styles.spinner} aria-hidden="true" /> : <Save size={16} aria-hidden="true" />} Salvar nome</button></form></section>

      <section className={styles.section} aria-labelledby="security-title"><div className={styles.sectionHeading}><div className={styles.sectionIcon}><LockKeyhole size={19} aria-hidden="true" /></div><div><h2 id="security-title">Segurança</h2><p>Proteja o acesso à sua conta.</p></div></div><div className={styles.securityActions}><div><h3>Alterar senha</h3><p>Receba um link seguro para criar uma nova senha.</p></div><button type="button" className={styles.secondaryButton} onClick={resetPassword} disabled={isResetting}>{isResetting ? "Enviando..." : "Redefinir senha"}</button></div><div className={styles.dangerAction}><div><h3>Excluir conta</h3><p>A conta será bloqueada agora e excluída definitivamente após 30 dias. Você poderá reativá-la nesse período.</p></div><button type="button" className={styles.dangerButton} onClick={deleteAccount} disabled={isDeleting}>{isDeleting ? <LoaderCircle size={16} className={styles.spinner} aria-hidden="true" /> : <Trash2 size={16} aria-hidden="true" />} Excluir conta</button></div></section>

      <section className={styles.section} aria-labelledby="plan-title"><div className={styles.sectionHeading}><div className={styles.sectionIcon}><Sparkles size={19} aria-hidden="true" /></div><div><h2 id="plan-title">Plano e uso</h2><p>Acompanhe os limites disponíveis na sua conta.</p></div></div><div className={styles.stats}><div><span>Plano atual</span><strong>{account.plan}</strong></div><div><span>Uso diário de IA</span><strong>{account.aiUsed}/{limits.ai}</strong><small>{aiRemaining} restante{aiRemaining === 1 ? "" : "s"}</small></div><div><span>Itens salvos</span><strong>{account.savedCount}/{limits.saved}</strong><small>{savedRemaining} espaço{savedRemaining === 1 ? "" : "s"} livre{savedRemaining === 1 ? "" : "s"}</small></div></div>{account.plan === "Plus" && <div className={styles.subscriptionBox}><div><h3>Plano Plus</h3>{subscription?.cancel_at_period_end ? <p>Cancelamento agendado. Seu plano Plus continua ativo até <strong>{formatPeriodEnd(subscription.current_period_end)}</strong>.</p> : <p>Status: <strong>Ativo</strong>{subscription?.current_period_end && <> · Próximo vencimento: <strong>{formatPeriodEnd(subscription.current_period_end)}</strong></>}</p>}</div><div className={styles.subscriptionButtons}>{subscription?.cancel_at_period_end ? <button type="button" className={styles.secondaryButton} onClick={() => void reactivateSubscription()} disabled={isSubscriptionActionLoading}>{isSubscriptionActionLoading ? "Aguarde..." : "Reativar assinatura"}</button> : <><button type="button" className={styles.secondaryButton} onClick={() => void openBillingPortal()} disabled={isSubscriptionActionLoading}>{isSubscriptionActionLoading ? "Aguarde..." : "Gerenciar assinatura"}</button><button type="button" className={styles.cancelButton} onClick={() => setShowCancelModal(true)} disabled={isSubscriptionActionLoading}>Cancelar assinatura</button></>}</div></div>}</section>

      <section className={styles.section} style={{ display: "none" }} aria-labelledby="preferences-title"><div className={styles.sectionHeading}><div className={styles.sectionIcon}><Palette size={19} aria-hidden="true" /></div><div><h2 id="preferences-title">Preferências</h2><p>Escolha como o Saturnools aparece para você.</p></div></div><div className={styles.preferenceRow}><div><h3>Tema</h3><p>A preferência fica salva neste dispositivo.</p></div><div className={styles.themeSwitch} role="group" aria-label="Tema da interface"><button type="button" className={theme === "dark" ? styles.selectedTheme : ""} onClick={() => setTheme("dark")}><Moon size={15} aria-hidden="true" /> Escuro {theme === "dark" && <Check size={14} aria-hidden="true" />}</button><button type="button" className={theme === "light" ? styles.selectedTheme : ""} onClick={() => setTheme("light")}><Sun size={15} aria-hidden="true" /> Claro {theme === "light" && <Check size={14} aria-hidden="true" />}</button></div></div></section>
    </>}
    {showCancelModal && <div className={styles.modalBackdrop} role="presentation" onMouseDown={(event) => event.target === event.currentTarget && !isSubscriptionActionLoading && setShowCancelModal(false)}><section className={styles.modal} role="dialog" aria-modal="true" aria-labelledby="account-cancel-title"><h2 id="account-cancel-title">Tem certeza que deseja cancelar sua assinatura?</h2><p>Seu plano Plus continuará ativo até {formatPeriodEnd(subscription?.current_period_end)}. Depois disso, sua conta voltará automaticamente para o plano Free.</p><div className={styles.modalActions}><button type="button" className={styles.secondaryButton} onClick={() => setShowCancelModal(false)} disabled={isSubscriptionActionLoading}>Voltar</button><button type="button" className={styles.cancelConfirmButton} onClick={() => void cancelSubscription()} disabled={isSubscriptionActionLoading}>{isSubscriptionActionLoading ? "Aguarde..." : "Cancelar assinatura"}</button></div></section></div>}
  </div></DashboardNavigation></main>;
}
