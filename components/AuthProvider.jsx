'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { getSupabaseClient } from '../lib/supabase/client';
import { signOutUser } from '../lib/supabase/auth';
import styles from './AuthProvider.module.css';

const AuthContext = createContext(null);
const PENDING_KEY = 'saturnools:pending-auth';
const TERMS_VERSION = '2026-09';

function writePending(value) {
  try {
    if (value) sessionStorage.setItem(PENDING_KEY, JSON.stringify(value));
    else sessionStorage.removeItem(PENDING_KEY);
  } catch { /* storage indisponível não deve bloquear a autenticação */ }
}

export function AuthProvider({ children }) {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [isAuthLoading, setIsAuthLoading] = useState(() => Boolean(getSupabaseClient()));
  const [authRequest, setAuthRequest] = useState(null);
  const [authMode, setAuthMode] = useState('login');
  const [pendingCallback, setPendingCallback] = useState(null);

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) return undefined;
    let mounted = true;
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (mounted) { setUser(session?.user ?? null); setIsAuthLoading(false); }
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      setIsAuthLoading(false);
    });
    return () => { mounted = false; subscription.unsubscribe(); };
  }, []);

  const requireAuth = useCallback(async ({ action, tool, context } = {}, callback) => {
    const supabase = getSupabaseClient();
    const { data } = supabase ? await supabase.auth.getSession() : { data: { session: null } };
    if (data.session?.user) {
      const lifecycleResponse = await fetch('/api/account/status', { headers: { Authorization: `Bearer ${data.session.access_token}` } });
      const lifecycleData = await lifecycleResponse.json().catch(() => null);
      if (lifecycleData?.lifecycle?.status === 'pending_deletion') {
        router.replace('/dashboard/conta');
        return undefined;
      }
      return callback?.(data.session);
    }

    const request = { action: action || 'ação protegida', tool: tool || document.title, route: `${window.location.pathname}${window.location.search}`, context: context || {} };
    writePending({ action: request.action, tool: request.tool, route: request.route });
    setAuthRequest(request);
    setPendingCallback(() => callback);
    return undefined;
  }, [router]);

  const closeAuth = useCallback(() => {
    setAuthRequest(null);
    setPendingCallback(null);
    writePending(null);
  }, []);

  const completeAuth = useCallback(async (session) => {
    const callback = pendingCallback;
    closeAuth();
    if (callback) await callback(session);
  }, [closeAuth, pendingCallback]);

  const value = useMemo(() => ({ user, isAuthLoading, requireAuth, signOut: signOutUser }), [user, isAuthLoading, requireAuth]);

  return <AuthContext.Provider value={value}>
    {children}
    {authRequest && <AuthModal request={authRequest} mode={authMode} setMode={setAuthMode} onClose={closeAuth} onSuccess={completeAuth} />}
  </AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth deve ser usado dentro de AuthProvider.');
  return value;
}

function AuthModal({ request, mode, setMode, onClose, onSuccess }) {
  const [showForm, setShowForm] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);

  async function submit(event) {
    event.preventDefault(); setStatus('');
    if (mode === 'signup' && !termsAccepted) {
      setStatus('É necessário aceitar os Termos de Uso e a Política de Privacidade.');
      return;
    }
    setLoading(true);
    try {
      const supabase = getSupabaseClient();
      if (!supabase) throw new Error('Configure o Supabase no arquivo .env.local.');
      const result = mode === 'login'
        ? await supabase.auth.signInWithPassword({ email: email.trim(), password })
        : await supabase.auth.signUp({ email: email.trim(), password, options: { data: { name: name.trim(), terms_accepted: true, terms_version: TERMS_VERSION } } });
      if (result.error) throw result.error;
      if (!result.data.session) { setStatus('Conta criada. Verifique seu e-mail para confirmar o cadastro e depois entre.'); return; }
      await onSuccess(result.data.session);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Não foi possível autenticar.';
      setStatus(message.includes('terms_acceptance_required') ? 'É necessário aceitar os Termos de Uso e a Política de Privacidade.' : message);
    } finally { setLoading(false); }
  }

  return <div className={styles.backdrop} role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    <section className={styles.modal} role="dialog" aria-modal="true" aria-labelledby="auth-modal-title">
      <button type="button" className={styles.close} onClick={onClose} aria-label="Fechar autenticação"><X size={19} /></button>
      <p className={styles.eyebrow}>SATURNOOLS</p>
      <h2 id="auth-modal-title">{showForm ? (mode === 'login' ? 'Entre para continuar' : 'Crie sua conta para continuar') : 'Crie sua conta para continuar'}</h2>
      <p>{showForm ? `É necessário ${mode === 'login' ? 'entrar' : 'criar uma conta'} para ${request.action}. Você voltará para esta ferramenta ao concluir.` : `Para usar esta ferramenta, você precisa estar cadastrado no Saturnools. Escolha uma opção para continuar.`}</p>
      {!showForm ? <div className={styles.choiceActions}>
        <button type="button" className={styles.submit} onClick={() => { setMode('signup'); setShowForm(true); }}>Criar conta</button>
        <button type="button" className={styles.secondary} onClick={() => { setMode('login'); setShowForm(true); }}>Entrar</button>
      </div> : <>
        <div className={styles.tabs} role="tablist" aria-label="Autenticação">
          <button type="button" className={mode === 'login' ? styles.activeTab : ''} onClick={() => { setMode('login'); setStatus(''); }}>Entrar</button>
          <button type="button" className={mode === 'signup' ? styles.activeTab : ''} onClick={() => { setMode('signup'); setStatus(''); }}>Criar conta</button>
        </div>
        <form onSubmit={submit} className={styles.form}>
          {mode === 'signup' && <label>Nome<input value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" required /></label>}
          <label>E-mail<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" required /></label>
          <label>Senha<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required /></label>
          {mode === 'signup' && <label className={styles.termsConsent}><input type="checkbox" checked={termsAccepted} onChange={(event) => setTermsAccepted(event.target.checked)} required /><span>Li e aceito os <a href="/termos-e-privacidade#termos-de-uso">Termos de Uso</a> e a <a href="/termos-e-privacidade#privacidade">Política de Privacidade</a>.</span></label>}
          <button type="submit" className={styles.submit} disabled={loading}>{loading ? 'Aguarde...' : mode === 'login' ? 'Entrar' : 'Criar conta'}</button>
        </form>
      </>}
      {status && <p className={styles.status} role="alert">{status}</p>}
    </section>
  </div>;
}
