'use client';

import Link from 'next/link';
import Image from 'next/image';
import React from 'react';
import { ChevronRight, LayoutDashboard, LogOut, Menu, Search, UserCircle, X } from 'lucide-react';
import styles from './Navbar.module.css';
import { useAuth } from './AuthProvider';

const defaultLinks = [
  { label: 'Em Destaque', href: '/#destaque' },
  { label: 'Ferramentas', href: '/#ferramentas' },
  { label: 'Sobre', href: '/#sobre' },
  { label: 'Planos', href: '/planos' },
];

export default function Navbar({ links = defaultLinks }) {
  const navbarRef = React.useRef(null);
  const [isOpen, setIsOpen] = React.useState(false);
  const [isProfileOpen, setIsProfileOpen] = React.useState(false);
  const { user, isAuthLoading, signOut } = useAuth();

  React.useEffect(() => {
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        setIsProfileOpen(false);
      }
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, []);

  React.useEffect(() => {
    const closeOnOutsideClick = (event) => {
      if (navbarRef.current && !navbarRef.current.contains(event.target)) {
        setIsOpen(false);
        setIsProfileOpen(false);
      }
    };

    document.addEventListener('pointerdown', closeOnOutsideClick);
    return () => document.removeEventListener('pointerdown', closeOnOutsideClick);
  }, []);

  const closeMenu = () => setIsOpen(false);

  async function handleSignOut() {
    await signOut();
    setIsProfileOpen(false);
  }

  return (
    <nav ref={navbarRef} className={styles.navbar} aria-label="Navegação principal">
      <Link href="/" aria-label="Voltar para a página inicial" onClick={closeMenu}>
        <Image src="/images/logo.png" alt="Saturnools" className={styles.logo} width={135} height={38} priority />
      </Link>
      <button type="button" className={styles.menuButton} aria-label={isOpen ? 'Fechar menu' : 'Abrir menu'} aria-expanded={isOpen} aria-controls="main-navigation-links" onClick={() => setIsOpen((open) => !open)}>
        {isOpen ? <X size={24} aria-hidden="true" /> : <Menu size={24} aria-hidden="true" />}
      </button>
      <div id="main-navigation-links" className={`${styles.navLinks} ${isOpen ? styles.navLinksOpen : ''}`}>
        {links.map((link) => (
          <a key={link.label} href={link.href} onClick={closeMenu}>
            {link.label}
          </a>
        ))}
      </div>
      <Search className={styles.searchIcon} size={22} aria-hidden="true" />
      {!isAuthLoading && (user ? (
        <div className={styles.profileWrapper}>
          <button
            type="button"
            className={styles.profileButton}
            aria-label="Abrir menu do perfil"
            aria-expanded={isProfileOpen}
            aria-haspopup="menu"
            onClick={() => setIsProfileOpen((open) => !open)}
          >
            <UserCircle size={24} aria-hidden="true" />
          </button>
          {isProfileOpen && (
            <div className={styles.profileMenu} role="menu">
              <div className={styles.profileHeading}><span className={styles.profileAvatar}><UserCircle size={18} aria-hidden="true" /></span><div><strong>Minha conta</strong><span className={styles.profileEmail}>{user.email}</span></div></div>
              <Link href="/dashboard" className={styles.profileLink} role="menuitem" onClick={() => { setIsProfileOpen(false); closeMenu(); }}><LayoutDashboard size={16} aria-hidden="true" /> Dashboard <ChevronRight size={14} aria-hidden="true" /></Link>
              <button type="button" className={styles.logoutButton} role="menuitem" onClick={handleSignOut}>
                <LogOut size={16} aria-hidden="true" />
                Sair <ChevronRight size={14} aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      ) : (
        <Link href="/login" className={styles.login} onClick={closeMenu}>Entrar</Link>
      ))}
    </nav>
  );
}
