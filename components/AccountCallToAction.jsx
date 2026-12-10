'use client';

import Link from 'next/link';
import { useAuth } from './AuthProvider';

// Leva visitantes ao cadastro e quem já está logado ao Dashboard.
export default function AccountCallToAction({ className, signUpLabel }) {
  const { user, isAuthLoading } = useAuth();

  // Enquanto a sessão carrega, reserva o espaço sem mostrar um botão que pode mudar.
  if (isAuthLoading) {
    return <span className={className} style={{ visibility: 'hidden' }} aria-hidden="true">{signUpLabel}</span>;
  }

  return user
    ? <Link href="/dashboard" className={className}>Ir para o Dashboard</Link>
    : <Link href="/cadastre-se" className={className}>{signUpLabel}</Link>;
}
