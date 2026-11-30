// Conexión a Supabase (la misma base que la app). La URL y la publishable key son públicas;
// lo que cada quien puede ver o cambiar lo deciden RLS y las funciones del servidor.
import { createClient } from '@supabase/supabase-js';

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://frjrbzpunnzbmzhnpslt.supabase.co';
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_KEY || 'sb_publishable_j92iZGi_0FowC8A4Jjya-Q_SNA0sd9h';

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, storageKey: 'junio-panel' },
});

export function check<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

export const money = (n: number) => `$${Number(n).toFixed(0)}`;

/** Hora en San José del Cabo (UTC-7 fijo, como el servidor). */
export function hora(iso: string) {
  const d = new Date(iso);
  return d.toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Mazatlan' });
}
