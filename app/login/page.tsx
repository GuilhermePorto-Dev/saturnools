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
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setStatusMessage("");

    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email") ?? "").trim();
    const password = String(formData.get("password") ?? "");
    const supabase = getSupabaseClient();

    if (!supabase) {
      setStatusMessage("Configure o Supabase no arquivo .env.local antes de entrar.");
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
            <h1 id="login-title">Entrar</h1>
            <p>Acesse suas ferramentas e continue de onde parou.</p>
          </div>

          <form className={styles.form} onSubmit={handleSubmit}>
            <div className={styles.fieldGroup}>
              <label htmlFor="email">E-mail</label>
              <input
                id="email"
                name="email"
                type="email"
                placeholder="voce@exemplo.com"
                autoComplete="email"
                required
              />
            </div>

            <div className={styles.fieldGroup}>
              <div className={styles.passwordLabel}>
                <label htmlFor="password">Senha</label>
                <Link href="#" className={styles.forgotLink}>
                  Esqueci minha senha
                </Link>
              </div>
              <input
                id="password"
                name="password"
                type="password"
                placeholder="Digite sua senha"
                autoComplete="current-password"
                required
              />
            </div>

            <button type="submit" className={styles.submitButton} disabled={isSubmitting}>
              {isSubmitting ? "Entrando..." : "Entrar"}
            </button>
          </form>

          <p className={styles.statusMessage} aria-live="polite">{statusMessage}</p>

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
