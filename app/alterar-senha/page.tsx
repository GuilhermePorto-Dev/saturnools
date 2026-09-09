"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Check, LoaderCircle } from "lucide-react";
import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getSupabaseClient } from "../../lib/supabase/client";
import styles from "../login/page.module.css";

const RECOVERY_FLOW_KEY = "saturnools:password-recovery";

export default function ChangePasswordPage() {
  const router = useRouter();
  const [isCheckingSession, setIsCheckingSession] = useState(() => Boolean(getSupabaseClient()));
  const [hasRecoverySession, setHasRecoverySession] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [isSuccess, setIsSuccess] = useState(false);

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) return undefined;
    let mounted = true;

    const hasRecoveryMarker = () => {
      try {
        return sessionStorage.getItem(RECOVERY_FLOW_KEY) === "active";
      } catch {
        return false;
      }
    };

    const clearRecoveryMarker = () => {
      try {
        sessionStorage.removeItem(RECOVERY_FLOW_KEY);
      } catch {
        // A indisponibilidade do storage não deve interromper o fluxo de auth.
      }
    };

    const markRecoveryFlow = () => {
      try {
        sessionStorage.setItem(RECOVERY_FLOW_KEY, "active");
      } catch {
        // A sessão do Supabase continua sendo a fonte de autenticação.
      }
    };

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;

      if (event === "PASSWORD_RECOVERY" && session) {
        markRecoveryFlow();
        setHasRecoverySession(true);
      } else if (event === "SIGNED_OUT") {
        clearRecoveryMarker();
        setHasRecoverySession(false);
      }

      setIsCheckingSession(false);
    });

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!mounted) return;
      setHasRecoverySession(Boolean(session && hasRecoveryMarker()));
      setIsCheckingSession(false);
    });

    return () => { mounted = false; subscription.unsubscribe(); };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password.length < 6) { setStatusMessage("A senha deve ter pelo menos 6 caracteres."); return; }
    if (password !== confirmation) { setStatusMessage("As senhas não coincidem."); return; }
    const supabase = getSupabaseClient();
    if (!supabase || isSubmitting || !hasRecoverySession) return;
    setIsSubmitting(true); setStatusMessage("");
    const { error } = await supabase.auth.updateUser({ password });
    if (error) { setStatusMessage("Não foi possível atualizar sua senha. Solicite um novo link e tente novamente."); setIsSubmitting(false); return; }
    try { sessionStorage.removeItem(RECOVERY_FLOW_KEY); } catch { /* ignore */ }
    setIsSuccess(true); setStatusMessage("Senha atualizada com sucesso. Redirecionando para sua conta...");
    window.setTimeout(() => router.replace("/dashboard/conta"), 1200);
  }

  return <main className={styles.page}><div className={styles.backgroundGlow} aria-hidden="true" /><header className={styles.header}><Link href="/" aria-label="Voltar para a Home do SATURNOOLS"><Image src="/images/logo.png" alt="SATURNOOLS" width={135} height={38} className={styles.logo} priority /></Link><Link href="/login" className={styles.backLink}><ArrowLeft size={17} aria-hidden="true" /> Voltar para entrar</Link></header><section className={styles.content} aria-labelledby="change-password-title"><div className={styles.card}><div className={styles.intro}><span className={styles.eyebrow}>Segurança da conta</span><h1 id="change-password-title">Alterar senha</h1><p>Crie uma nova senha segura para continuar usando sua conta.</p></div>{isCheckingSession ? <p className={styles.statusMessage}><LoaderCircle size={16} className={styles.spinner} aria-hidden="true" /> Validando seu link...</p> : hasRecoverySession && !isSuccess ? <form className={styles.form} onSubmit={handleSubmit}><div className={styles.fieldGroup}><label htmlFor="new-password">Nova senha</label><input id="new-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Digite sua nova senha" autoComplete="new-password" minLength={6} required /></div><div className={styles.fieldGroup}><label htmlFor="confirm-password">Confirmar nova senha</label><input id="confirm-password" type="password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} placeholder="Digite a senha novamente" autoComplete="new-password" minLength={6} required /></div><button type="submit" className={styles.submitButton} disabled={isSubmitting}>{isSubmitting ? "Atualizando..." : "Atualizar senha"}</button></form> : isSuccess ? <div className={styles.statusMessage}><Check size={18} aria-hidden="true" /> {statusMessage}</div> : <div className={styles.statusMessage}><span>Este link de recuperação é inválido ou expirou.</span><br /><Link href="/login" className={styles.signupLink}>Solicitar novo link</Link></div>}{!isSuccess && statusMessage && !isCheckingSession && hasRecoverySession && <p className={styles.statusMessage} role="alert">{statusMessage}</p>} {!isCheckingSession && !hasRecoverySession && !statusMessage && <p className={styles.statusMessage} role="alert">Abra o link enviado para seu e-mail para alterar a senha.</p>}</div></section><footer className={styles.footer}>© 2026 SATURNOOLS. Todos os direitos reservados.</footer></main>;
}
