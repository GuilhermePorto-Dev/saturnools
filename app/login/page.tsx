"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { getSupabaseClient } from "../../lib/supabase/client";
import styles from "./page.module.css";

export default function LoginPage() {
  const router = useRouter();
  const [isRecoveryRequest, setIsRecoveryRequest] = useState(false);
  const [recoveryEmail, setRecoveryEmail] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [isRecoverySent, setIsRecoverySent] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setStatusMessage("");
    setIsRecoverySent(false);

    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email") ?? "").trim();
    const password = String(formData.get("password") ?? "");
    const supabase = getSupabaseClient();

    if (!supabase) {
      setStatusMessage("Configure o Supabase no arquivo .env.local antes de entrar.");
      setIsSubmitting(false);
      return;
    }

    if (isRecoveryRequest) {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/alterar-senha`,
      });

      if (error) {
        setStatusMessage("Não foi possível enviar o link de recuperação. Tente novamente.");
      } else {
        setIsRecoverySent(true);
        setStatusMessage("Se o e-mail estiver cadastrado, você receberá um link para redefinir sua senha.");
      }
      setIsSubmitting(false);
      return;
    }

    const { error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) {
      setStatusMessage("E-mail ou senha inválidos. Tente novamente.");
      setIsSubmitting(false);
      return;
    }

    router.push("/");
  }

  return (
    <main className={styles.page}>
      <div className={styles.backgroundGlow} aria-hidden="true" />

      <header className={styles.header}>
        <Link href="/" aria-label="Voltar para a Home do SATURNOOLS">
          <Image
            src="/images/logo.png"
            alt="SATURNOOLS"
            width={135}
            height={38}
            className={styles.logo}
            priority
          />
        </Link>

        <Link href="/" className={styles.backLink}>
          <ArrowLeft size={17} aria-hidden="true" />
          Voltar para a Home
        </Link>
      </header>

      <section className={styles.content} aria-labelledby="login-title">
        <div className={styles.card}>
          <div className={styles.intro}>
            <span className={styles.eyebrow}>Bem-vindo de volta</span>
            <h1 id="login-title">{isRecoveryRequest ? "Redefinir senha" : "Entrar"}</h1>
            <p>{isRecoveryRequest ? "Enviaremos um link seguro para o seu e-mail." : "Acesse suas ferramentas e continue de onde parou."}</p>
          </div>

          <form className={styles.form} onSubmit={handleSubmit}>
            <div className={styles.fieldGroup}>
              <label htmlFor="email">E-mail</label>
              <input
                id="email"
                name="email"
                type="email"
                value={recoveryEmail}
                onChange={(event) => setRecoveryEmail(event.target.value)}
                placeholder="voce@exemplo.com"
                autoComplete="email"
                required
              />
            </div>

            {!isRecoveryRequest && <div className={styles.fieldGroup}>
              <div className={styles.passwordLabel}>
                <label htmlFor="password">Senha</label>
                <button type="button" className={styles.forgotLink} onClick={() => { setIsRecoveryRequest(true); setStatusMessage(""); }}>
                  Esqueci minha senha
                </button>
              </div>
              <input
                id="password"
                name="password"
                type="password"
                placeholder="Digite sua senha"
                autoComplete="current-password"
                required
              />
            </div>}

            <button type="submit" className={styles.submitButton} disabled={isSubmitting}>
              {isSubmitting ? "Enviando..." : isRecoveryRequest ? "Enviar link de recuperação" : "Entrar"}
            </button>
          </form>

          <p className={`${styles.statusMessage} ${isRecoverySent ? styles.statusSuccess : ""}`} aria-live="polite">{statusMessage}</p>

          {isRecoveryRequest && <p className={styles.signupText}>
            <button type="button" className={styles.forgotLink} onClick={() => { setIsRecoveryRequest(false); setStatusMessage(""); }}>
              Voltar para entrar
            </button>
          </p>}

          <p className={styles.signupText}>
            Ainda não tem uma conta?{" "}
            <Link href="/cadastre-se" className={styles.signupLink}>
              Criar uma conta
            </Link>
          </p>
        </div>
      </section>

      <footer className={styles.footer}>
        © 2026 SATURNOOLS. Todos os direitos reservados.
      </footer>
    </main>
  );
}
