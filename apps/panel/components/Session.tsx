'use client';
// Sesión del panel: pide entrar con código y deja pasar solo al personal (barista o dueño).
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { supabase } from '@/lib/supabase';

export type Role = 'cliente' | 'barista' | 'dueno';
type Staff = { id: string; name: string; role: Role };

const Ctx = createContext<Staff | null>(null);
export const useStaff = () => {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStaff fuera de Session');
  return s;
};

export function Session({ children }: { children: ReactNode }) {
  const [state, setState] = useState<'cargando' | 'fuera' | 'sin_permiso' | Staff>('cargando');

  useEffect(() => {
    const load = async (uid: string | undefined) => {
      if (!uid) return setState('fuera');
      const { data } = await supabase.from('profiles').select('full_name, role').eq('id', uid).maybeSingle();
      const p = data as { full_name: string; role: Role } | null;
      if (!p || p.role === 'cliente') return setState('sin_permiso');
      setState({ id: uid, name: p.full_name, role: p.role });
    };
    supabase.auth.getSession().then(({ data }) => load(data.session?.user.id));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => {
      setTimeout(() => load(s?.user.id), 0);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  if (state === 'cargando') return <p className="centro muted">Cargando…</p>;
  if (state === 'fuera') return <SignIn />;
  if (state === 'sin_permiso') {
    return (
      <div className="centro tarjeta angosta">
        <h1>Sin permiso</h1>
        <p>Tu cuenta no es de personal de Junio. Pide al dueño que te dé acceso.</p>
        <button className="ghost" onClick={() => supabase.auth.signOut()}>
          Usar otra cuenta
        </button>
      </div>
    );
  }
  return <Ctx.Provider value={state}>{children}</Ctx.Provider>;
}

function SignIn() {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const clean = email.trim().toLowerCase();

  const run = async (fn: () => Promise<{ error: { message: string } | null }>, after?: () => void) => {
    setBusy(true);
    setError('');
    const { error } = await fn();
    setBusy(false);
    if (error) setError(error.message);
    else after?.();
  };

  return (
    <div className="centro tarjeta angosta">
      <img src="/logo-negro.png" alt="Junio" width={90} />
      <h1>Panel de Junio</h1>
      {!sent ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            // shouldCreateUser: false → el panel no crea cuentas nuevas
            run(() => supabase.auth.signInWithOtp({ email: clean, options: { shouldCreateUser: false } }), () => setSent(true));
          }}
        >
          <p>Te mandamos un código a tu correo.</p>
          <input type="email" placeholder="Tu correo" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
          <button disabled={busy || !clean.includes('@')}>Mandarme el código</button>
        </form>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); run(() => supabase.auth.verifyOtp({ email: clean, token: code, type: 'email' })); }}>
          <p>Escribe el código que llegó a {clean}.</p>
          <input
            className="codigo"
            inputMode="numeric"
            autoComplete="one-time-code"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 8))}
            autoFocus
          />
          <button disabled={busy || code.length < 6}>Entrar</button>
          <button type="button" className="ghost" onClick={() => { setSent(false); setCode(''); }}>
            Usar otro correo
          </button>
        </form>
      )}
      {!!error && <p className="alerta">Algo salió mal: {error}</p>}
    </div>
  );
}
