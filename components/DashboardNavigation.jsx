"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  Bookmark,
  CircleUserRound,
  Heart,
  LayoutDashboard,
  LogOut,
  Menu,
  Home,
  Sparkles,
  X,
} from "lucide-react";
import { getSupabaseClient } from "../lib/supabase/client";
import { signOutUser } from "../lib/supabase/auth";
import styles from "./DashboardNavigation.module.css";

const navigation = [
  { label: "Visão Geral", href: "/dashboard", icon: LayoutDashboard },
  { label: "Ferramentas Favoritas", href: "/dashboard/ferramentas-favoritas", icon: Heart },
  { label: "Salvos", href: "/dashboard/salvos", icon: Bookmark },
  { label: "Conta", href: "/dashboard/conta", icon: CircleUserRound },
];

function getUserName(user) {
  const metadataName = user?.user_metadata?.name;
  if (typeof metadataName === "string" && metadataName.trim()) return metadataName.trim();
  return user?.email || "Usuário";
}

export default function DashboardNavigation({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const profileRef = useRef(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [user, setUser] = useState(null);
  const [accountLifecycle, setAccountLifecycle] = useState(null);
  const [isReactivating, setIsReactivating] = useState(false);

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) return undefined;

    let isMounted = true;
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (isMounted) setUser(session?.user ?? null);
      if (session?.access_token) {
        const response = await fetch("/api/account/status", { headers: { Authorization: `Bearer ${session.access_token}` } });
        const result = await response.json().catch(() => null);
        if (isMounted && response.ok) setAccountLifecycle(result?.lifecycle ?? null);
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      setIsProfileOpen(false);
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  async function reactivateAccount() {
    if (isReactivating) return;
    const supabase = getSupabaseClient();
    const { data } = await supabase?.auth.getSession() ?? { data: { session: null } };
    if (!data.session?.access_token) return router.replace("/login");
    setIsReactivating(true);
    const response = await fetch("/api/account/reactivate", { method: "POST", headers: { Authorization: `Bearer ${data.session.access_token}` } });
    if (response.ok) {
      setAccountLifecycle(null);
      window.location.reload();
    }
    setIsReactivating(false);
  }

  useEffect(() => {
    function closeProfileOnOutsideClick(event) {
      if (profileRef.current && !profileRef.current.contains(event.target)) setIsProfileOpen(false);
    }

    document.addEventListener("mousedown", closeProfileOnOutsideClick);
    return () => document.removeEventListener("mousedown", closeProfileOnOutsideClick);
  }, []);

  useEffect(() => {
    function closeMenuOnEscape(event) {
      if (event.key === "Escape") {
        setIsMenuOpen(false);
        setIsProfileOpen(false);
      }
    }

    document.addEventListener("keydown", closeMenuOnEscape);
    return () => document.removeEventListener("keydown", closeMenuOnEscape);
  }, []);

  function closeMenu() {
    setIsMenuOpen(false);
  }

  async function handleSignOut() {
    await signOutUser();
    setIsProfileOpen(false);
    router.replace("/login");
  }

  return (
    <>
      <aside className={`${styles.sidebar} ${isMenuOpen ? styles.sidebarOpen : ""}`}>
        <div className={styles.sidebarHeader}>
          <Link href="/" onClick={closeMenu} aria-label="Voltar para a página inicial">
            <Image src="/images/logo.png" alt="Saturnools" width={135} height={38} className={styles.logo} priority />
          </Link>
          <button type="button" className={styles.closeMenu} onClick={closeMenu} aria-label="Fechar menu">
            <X size={21} aria-hidden="true" />
          </button>
        </div>

        <nav className={styles.sidebarNav} aria-label="Navegação da dashboard">
          <span className={styles.navCaption}>Sua área</span>
          {navigation.map(({ label, href, icon: Icon }) => {
            const isActive = pathname === href;
            return (
              <Link key={href} href={href} className={`${styles.navLink} ${isActive ? styles.navLinkActive : ""}`} aria-current={isActive ? "page" : undefined} onClick={closeMenu}>
                <Icon size={18} aria-hidden="true" />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>

        <button type="button" className={styles.logout} onClick={handleSignOut}>
          <LogOut size={18} aria-hidden="true" />
          Sair
        </button>
      </aside>

      {isMenuOpen && <button type="button" className={styles.overlay} onClick={closeMenu} aria-label="Fechar menu" />}

      <section className={styles.content}>
        <header className={styles.topbar}>
          <button type="button" className={styles.menuButton} onClick={() => setIsMenuOpen(true)} aria-label="Abrir menu" aria-expanded={isMenuOpen}>
            <Menu size={23} aria-hidden="true" />
          </button>
          <div className={styles.topbarTitle}>
            <Sparkles size={18} aria-hidden="true" />
            <span>Dashboard</span>
          </div>
          <Link href="/" className={styles.homeLink}><Home size={16} aria-hidden="true" /> Voltar para Home</Link>
          <div className={styles.profileWrapper} ref={profileRef}>
            <button type="button" className={styles.accountButton} onClick={() => setIsProfileOpen((open) => !open)} aria-label="Abrir menu do perfil" aria-expanded={isProfileOpen} aria-haspopup="menu">
              <CircleUserRound size={20} aria-hidden="true" />
            </button>
            {isProfileOpen && (
              <div className={styles.profileMenu} role="menu">
                <span className={styles.profileName}>{getUserName(user)}</span>
                {user?.email && <span className={styles.profileEmail}>{user.email}</span>}
                <button type="button" className={styles.logoutButton} role="menuitem" onClick={handleSignOut}>
                  <LogOut size={16} aria-hidden="true" />
                  Sair
                </button>
              </div>
            )}
          </div>
        </header>
        {accountLifecycle?.status === "pending_deletion" ? (
          <main className={styles.blockedAccount}>
            <div className={styles.blockedCard}>
              <Sparkles size={24} aria-hidden="true" />
              <p className={styles.blockedKicker}>Conta bloqueada</p>
              <h1>Sua conta será excluída em breve</h1>
              <p>Você não pode usar ferramentas, salvar resultados ou acessar seus arquivos durante o processo de exclusão.</p>
              {accountLifecycle.scheduled_deletion_at && <strong>Exclusão prevista para {new Intl.DateTimeFormat("pt-BR", { dateStyle: "long" }).format(new Date(accountLifecycle.scheduled_deletion_at))}.</strong>}
              <button type="button" className={styles.reactivateButton} onClick={() => void reactivateAccount()} disabled={isReactivating}>{isReactivating ? "Reativando..." : "Reativar minha conta"}</button>
              <button type="button" className={styles.blockedSignOut} onClick={handleSignOut}>Sair</button>
            </div>
          </main>
        ) : children}
      </section>
    </>
  );
}
