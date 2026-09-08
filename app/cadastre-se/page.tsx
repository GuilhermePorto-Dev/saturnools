"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Eye, EyeOff } from "lucide-react";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { getSupabaseClient } from "../../lib/supabase/client";
import styles from "./page.module.css";

type FormValues = {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
};

type FormErrors = Partial<Record<keyof FormValues, string>>;

const initialValues: FormValues = {
  name: "",
  email: "",
  password: "",
  confirmPassword: "",
};

function validate(values: FormValues): FormErrors {
  const errors: FormErrors = {};

  if (!values.name.trim()) errors.name = "Informe seu nome.";
  if (!values.email.trim()) {
    errors.email = "Informe seu e-mail.";
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) {
    errors.email = "Digite um e-mail válido.";
  }
  if (!values.password) errors.password = "Informe uma senha.";
  if (!values.confirmPassword) {
    errors.confirmPassword = "Confirme sua senha.";
  } else if (values.password !== values.confirmPassword) {
    errors.confirmPassword = "As senhas não coincidem.";
  }

  return errors;
}

export default function CadastroPage() {
  const router = useRouter();
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState<FormErrors>({});
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");

  function handleChange(field: keyof FormValues, value: string) {
    const nextValues = { ...values, [field]: value };
    setValues(nextValues);
    setStatusMessage("");

    if (errors[field]) {
      setErrors({ ...errors, ...validate(nextValues) });
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors = validate(values);
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) return;

    setIsSubmitting(true);
    try {
      const supabase = getSupabaseClient();
      if (!supabase) throw new Error("Configure o Supabase no arquivo .env.local antes de criar uma conta.");

      const { data, error } = await supabase.auth.signUp({
        email: values.email.trim(),
        password: values.password,
        options: { data: { name: values.name.trim() } },
      });

      if (error) throw error;

      setIsSubmitting(false);
      if (data.session) {
        router.push("/");
      } else {
        setStatusMessage("Conta criada. Verifique seu e-mail para confirmar o cadastro e depois entre.");
      }
    } catch (error) {
      setIsSubmitting(false);
      setStatusMessage(error instanceof Error ? error.message : "Não foi possível criar sua conta.");
    }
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

      <section className={styles.content} aria-labelledby="signup-title">
        <div className={styles.card}>
          <div className={styles.intro}>
            <span className={styles.eyebrow}>Comece agora</span>
            <h1 id="signup-title">Criar sua conta</h1>
            <p>Tenha suas ferramentas favoritas sempre por perto.</p>
          </div>

          <form className={styles.form} onSubmit={handleSubmit} noValidate>
            <div className={styles.fieldGroup}>
              <label htmlFor="name">Nome</label>
              <input
                id="name"
                name="name"
                type="text"
                placeholder="Seu nome"
                autoComplete="name"
                value={values.name}
                onChange={(event) => handleChange("name", event.target.value)}
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? "name-error" : undefined}
              />
              {errors.name && <p className={styles.error} id="name-error">{errors.name}</p>}
            </div>

            <div className={styles.fieldGroup}>
              <label htmlFor="email">E-mail</label>
              <input
                id="email"
                name="email"
                type="email"
                placeholder="voce@exemplo.com"
                autoComplete="email"
                value={values.email}
                onChange={(event) => handleChange("email", event.target.value)}
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? "email-error" : undefined}
              />
              {errors.email && <p className={styles.error} id="email-error">{errors.email}</p>}
            </div>

            <div className={styles.fieldGroup}>
              <label htmlFor="password">Senha</label>
              <div className={styles.passwordInput}>
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Crie uma senha"
                  autoComplete="new-password"
                  value={values.password}
                  onChange={(event) => handleChange("password", event.target.value)}
                  aria-invalid={Boolean(errors.password)}
                  aria-describedby={errors.password ? "password-error" : undefined}
                />
                <button
                  type="button"
                  className={styles.visibilityButton}
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                >
                  {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                </button>
              </div>
              {errors.password && <p className={styles.error} id="password-error">{errors.password}</p>}
            </div>

            <div className={styles.fieldGroup}>
              <label htmlFor="confirm-password">Confirmar senha</label>
              <div className={styles.passwordInput}>
                <input
                  id="confirm-password"
                  name="confirmPassword"
                  type={showConfirmPassword ? "text" : "password"}
                  placeholder="Repita sua senha"
                  autoComplete="new-password"
                  value={values.confirmPassword}
                  onChange={(event) => handleChange("confirmPassword", event.target.value)}
                  aria-invalid={Boolean(errors.confirmPassword)}
                  aria-describedby={errors.confirmPassword ? "confirm-password-error" : undefined}
                />
                <button
                  type="button"
                  className={styles.visibilityButton}
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  aria-label={showConfirmPassword ? "Ocultar confirmação de senha" : "Mostrar confirmação de senha"}
                >
                  {showConfirmPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                </button>
              </div>
              {errors.confirmPassword && <p className={styles.error} id="confirm-password-error">{errors.confirmPassword}</p>}
            </div>

            <button type="submit" className={styles.submitButton} disabled={isSubmitting}>
              {isSubmitting ? "Criando..." : "Criar conta"}
            </button>
          </form>

          <p className={styles.statusMessage} aria-live="polite">{statusMessage}</p>
          <p className={styles.signupText}>
            Já possui uma conta?{" "}
            <Link href="/login" className={styles.signupLink}>Entrar</Link>
          </p>
        </div>
      </section>

      <footer className={styles.footer}>© 2026 SATURNOOLS. Todos os direitos reservados.</footer>
    </main>
  );
}
