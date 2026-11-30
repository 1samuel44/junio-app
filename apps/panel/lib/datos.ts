// Lecturas y acciones del panel. Todo pasa por RLS y por las funciones del servidor.
import { check, supabase } from './supabase';

export type Status = 'esperando_pago' | 'recibido' | 'preparando' | 'listo' | 'entregado' | 'cancelado';

export type Item = {
  id: number;
  category_id: number;
  name_es: string;
  size: string;
  base_price: number;
  is_available: boolean;
  is_coffee: boolean;
  sort: number;
};
export type Option = { id: number; item_id: number; kind: string; name_es: string; price_delta: number; is_default: boolean };
export type Category = { id: number; name_es: string; sort: number };

export type Order = {
  id: string;
  number: number;
  status: Status;
  payment_method: 'app' | 'barra';
  is_paid: boolean;
  total: number;
  discount: number;
  note: string | null;
  created_at: string;
  reward_id: string | null;
  profiles: { full_name: string } | null;
  order_items: { id: number; item_id: number; option_ids: number[]; qty: number; is_reward: boolean }[];
};

export async function fetchMenu() {
  const [cats, items, opts] = await Promise.all([
    supabase.from('menu_categories').select('id, name_es, sort').order('sort'),
    supabase.from('menu_items').select('id, category_id, name_es, size, base_price, is_available, is_coffee, sort').order('sort'),
    supabase.from('item_options').select('id, item_id, kind, name_es, price_delta, is_default').order('id'),
  ]);
  return {
    categories: check(cats) as Category[],
    items: (check(items) as Item[]).map((i) => ({ ...i, base_price: Number(i.base_price) })),
    options: (check(opts) as Option[]).map((o) => ({ ...o, price_delta: Number(o.price_delta) })),
  };
}

/** Pedidos abiertos de las últimas 18 horas (lo que la barra tiene que ver hoy). */
export async function fetchOpenOrders(): Promise<Order[]> {
  const since = new Date(Date.now() - 18 * 3600_000).toISOString();
  const rows = check(
    await supabase
      .from('orders')
      .select(
        'id, number, status, payment_method, is_paid, total, discount, note, created_at, reward_id, profiles (full_name), order_items (id, item_id, option_ids, qty, is_reward)',
      )
      .in('status', ['esperando_pago', 'recibido', 'preparando', 'listo'])
      .gte('created_at', since)
      .order('created_at'),
  ) as unknown as Order[];
  return rows.map((o) => ({ ...o, total: Number(o.total), discount: Number(o.discount) }));
}

export async function moveOrder(id: string, status: Status) {
  check(await supabase.rpc('move_order', { p_order: id, p_status: status }));
}

export async function cancelOrder(id: string): Promise<string> {
  return check(await supabase.rpc('cancel_order', { p_order: id })) as string;
}

/** Cobrado en la barra: marca pagado y da el sello de la compra. */
export async function markPaid(id: string): Promise<string> {
  return check(await supabase.rpc('mark_order_paid', { p_order: id, p_mp_payment: null })) as string;
}

/** Escanear el QR de la tarjeta del cliente: da el sello (máximo 1 al día). */
export async function scanQr(token: string): Promise<string> {
  // La app muestra el QR como "junio:<token>"
  const clean = token.trim().replace(/^junio:/i, '');
  return check(await supabase.rpc('scan_qr', { p_token: clean })) as string;
}

export const stampMessage: Record<string, string> = {
  otorgado: 'Sello dado ✓',
  ya_hoy: 'Ya tenía su sello de hoy',
  recompensa: '¡Completó su tarjeta! Ya tiene su bebida gratis',
  qr_invalido: 'Código vencido o ya usado. Pide que lo muestre otra vez.',
  ya_pagado: 'Ya estaba pagado',
};
