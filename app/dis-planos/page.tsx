"use client";

import { Check, CircleHelp, LoaderCircle, Rocket, X } from "lucide-react";
import { useEffect, useState } from "react";
import Navbar from "../../components/Navbar";
import { useAuth } from "../../components/AuthProvider";
import { getSupabaseClient } from "../../lib/supabase/client";
import { getPlanLimits } from "../../lib/plan/limits";
import styles from "./page.module.css";

const plans = [
  { name: "Free", price: "R$ 0", description: "Para começar a explorar o Saturnools.", features: ["5 ferramentas favoritas", "5 usos de IA por dia", "5 salvos", "2.000 caracteres de TTS"], action: "Começar grátis", href: "/cadastre-se" },
  { name: "Plus", price: "R$ 19,90", description: "Mais espaço para fazer suas ideias acontecerem.", features: ["10 ferramentas favoritas", "10 usos de IA por dia", "10 salvos", "5.000 caracteres de TTS"], action: "Assinar Plus", recommended: true },
];

const comparison = [
  ["Ferramentas favoritas", "5", "10"],
  ["Usos de IA por dia", "5", "10"],
  ["Itens salvos", "5", "10"],
  ["Caracteres de TTS", "2.000", "5.000"],
];

const faqs = [
  ["Posso começar sem pagar?", "Sim. O plano Free não tem custo e já dá acesso aos recursos essenciais do Saturnools."],
  ["Como funciona o upgrade?", "Ao escolher o Plus, você será direcionado ao checkout seguro do Stripe para concluir a assinatura."],
  ["Posso cancelar quando quiser?", "Sim. O gerenciamento e o cancelamento da assinatura ficam disponíveis pelos canais de cobrança do Stripe."],
  ["O que acontece depois do pagamento?", "Ao concluir o checkout, você volta para esta página. A ativação do plano depende da confirmação da assinatura."],
];

export default function PlanosPage() {
  const { user, isAuthLoading, requireAuth } = useAuth() as {
    user: { id: string } | null;
    isAuthLoading: boolean;
    requireAuth: (request: { action: string; tool: string }, callback: (session: { access_token?: string }) => void) => Promise<void>;
  };
  const [isCheckoutLoading, setIsCheckoutLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<"success" | "error" | "info">("info");
  const [isPlus, setIsPlus] = useState(false);
  const [isPlanLoading, setIsPlanLoading] = useState(true);
  async function loadPlanStatus() {
    const supabase = getSupabaseClient();
    if (!supabase) throw new Error("Supabase não configurado.");
    const planLimits = await getPlanLimits(supabase);
    setIsPlus(planLimits.isPlus);
  }

  useEffect(() => {
    let active = true;
    async function loadPlan() {
      if (!user) { setIsPlus(false); setIsPlanLoading(false); return; }
      try { await loadPlanStatus(); } catch (error) { if (active) { setMessage(error instanceof Error ? error.message : "Não foi possível consultar sua assinatura."); setMessageType("error"); } }
      if (active) setIsPlanLoading(false);
    }
    void loadPlan();
    return () => { active = false; };
  }, [user]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      const result = new URLSearchParams(window.location.search).get("checkout");
      if (result === "success") { setMessage("Pagamento recebido. Estamos confirmando sua assinatura Plus."); setMessageType("success"); }
      if (result === "cancelled") { setMessage("Checkout cancelado. Você pode tentar novamente quando quiser."); setMessageType("info"); }
    }, 0);
    return () => window.clearTimeout(timeoutId);
  }, []);

  async function startCheckout(session?: { access_token?: string }) {
    setIsCheckoutLoading(true);
    setMessage("");
    try {
      const supabase = getSupabaseClient();
      const currentSession = session ?? (await supabase?.auth.getSession())?.data.session;
      if (!currentSession?.access_token) throw new Error("Não foi possível validar sua sessão. Entre novamente para continuar.");
      const response = await fetch("/api/stripe/checkout", { method: "POST", headers: { Authorization: `Bearer ${currentSession.access_token}` } });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível iniciar a assinatura.");
      window.location.assign(data.url);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Não foi possível iniciar a assinatura.");
      setMessageType("error");
      setIsCheckoutLoading(false);
    }
  }

  function handlePlusClick() {
    setMessage("");
    if (isAuthLoading) return;
    if (user) { void (isPlus ? openPortal() : startCheckout()); return; }
    void requireAuth({ action: "assinar o plano Plus", tool: "Planos" }, (session) => startCheckout(session));
  }

  async function openPortal() {
    setIsCheckoutLoading(true);
    try {
      const session = (await getSupabaseClient()?.auth.getSession())?.data.session;
      const response = await fetch("/api/stripe/portal", { method: "POST", headers: session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {} });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível abrir o gerenciamento.");
      window.location.assign(data.url);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Não foi possível abrir o gerenciamento."); setMessageType("error"); setIsCheckoutLoading(false); }
  }

  const plusAction = isPlus ? "Gerenciar assinatura" : "Assinar Plus";

  return <main className={styles.page}>
    <Navbar links={[{ label: "Em Destaque", href: "/#destaque" }, { label: "Ferramentas", href: "/#ferramentas" }, { label: "Sobre", href: "/#sobre" }, { label: "Planos", href: "/planos" }]} />
    <div className={styles.backgroundGlow} aria-hidden="true" />
    <section className={styles.hero} aria-labelledby="plans-title">
      <span className={styles.eyebrow}>Escolha seu ritmo</span>
      <h1 id="plans-title">Planos simples para ir mais longe.</h1>
      <p>Comece gratuitamente ou desbloqueie mais possibilidades para suas ferramentas favoritas.</p>
    </section>
    {message && <div className={`${styles.notice} ${styles[messageType]}`} role={messageType === "error" ? "alert" : "status"}>{messageType === "success" ? <Check size={17} /> : messageType === "error" ? <X size={17} /> : <CircleHelp size={17} />}{message}</div>}
    <section className={styles.planGrid} aria-label="Planos disponíveis">
      {plans.map((plan) => <article key={plan.name} className={`${styles.planCard} ${plan.recommended ? styles.recommended : ""}`}>
        {plan.recommended && <span className={styles.badge}>Recomendado</span>}
        <div className={styles.planIcon} aria-hidden="true">{plan.recommended ? <Rocket size={21} /> : <CircleHelp size={21} />}</div>
        <h2>{plan.name}</h2><p className={styles.planDescription}>{plan.description}</p>
        <div className={styles.price}>{plan.price}<span>/mês</span></div>
        <ul>{plan.features.map((feature) => <li key={feature}><Check size={17} aria-hidden="true" />{feature}</li>)}</ul>
        {plan.recommended ? <button type="button" className={styles.primaryButton} onClick={handlePlusClick} disabled={isCheckoutLoading || isAuthLoading || isPlanLoading}>{isCheckoutLoading ? <><LoaderCircle size={17} className={styles.spinner} /> Aguarde...</> : isPlus ? plusAction : plan.action}</button> : <a className={styles.secondaryButton} href={plan.href}>{plan.action}</a>}
      </article>)}
    </section>
    <section className={styles.section} aria-labelledby="comparison-title"><div className={styles.sectionHeading}><span className={styles.eyebrow}>Tudo lado a lado</span><h2 id="comparison-title">Compare os planos.</h2></div><div className={styles.comparison} role="table"><div className={styles.comparisonRow + " " + styles.comparisonHeader} role="row"><span role="columnheader">Recurso</span><span role="columnheader">Free</span><span role="columnheader">Plus</span></div>{comparison.map(([label, free, plus]) => <div className={styles.comparisonRow} role="row" key={label}><span role="cell">{label}</span><span role="cell">{free}</span><span className={styles.plusValue} role="cell">{plus}</span></div>)}</div></section>
    <section className={styles.section} aria-labelledby="faq-title"><div className={styles.sectionHeading}><span className={styles.eyebrow}>Dúvidas frequentes</span><h2 id="faq-title">Antes de decolar.</h2></div><div className={styles.faq}>{faqs.map(([question, answer]) => <details key={question}><summary>{question}<span aria-hidden="true">+</span></summary><p>{answer}</p></details>)}</div></section>
    <section className={styles.cta}><h2>Pronto para entrar em órbita?</h2><p>Comece do seu jeito e tenha ferramentas úteis sempre à mão.</p><button type="button" className={styles.primaryButton} onClick={handlePlusClick} disabled={isCheckoutLoading || isAuthLoading || isPlanLoading}>{isCheckoutLoading ? "Aguarde..." : isPlus ? "Gerenciar assinatura" : "Quero o Plus"}</button></section>
    <footer className={styles.footer}>© 2026 SATURNOOLS. Todos os direitos reservados.</footer>
  </main>;
}
