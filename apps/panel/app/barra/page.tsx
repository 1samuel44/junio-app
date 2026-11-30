'use client';
// Modo barra: pedidos en vivo (Recibidos → Preparando → Listos), cobrar en barra y escanear la tarjeta.
import { useCallback, useEffect, useRef, useState } from 'react';

import { Scanner } from '@/components/Scanner';
import {
  cancelOrder,
  fetchMenu,
  fetchOpenOrders,
  markPaid,
  moveOrder,
  stampMessage,
  type Option,
  type Item,
  type Order,
  type Status,
} from '@/lib/datos';
import { hora, money, supabase } from '@/lib/supabase';

const COLUMNS: { status: Status; title: string; next?: Status; action?: string }[] = [
  { status: 'recibido', title: 'Recibidos', next: 'preparando', action: 'Preparar' },
  { status: 'preparando', title: 'Preparando', next: 'listo', action: 'Listo' },
  { status: 'listo', title: 'Listos para recoger', next: 'entregado', action: 'Entregado' },
];

export default function Barra() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [menu, setMenu] = useState<{ items: Item[]; options: Option[] }>({ items: [], options: [] });
  const [error, setError] = useState('');
  const [flash, setFlash] = useState('');
  const seen = useRef<Set<string> | null>(null);
  const [fresh, setFresh] = useState<Set<string>>(new Set());

  const load = useCallback(async () => {
    try {
      const list = await fetchOpenOrders();
      // Resaltar los pedidos que acaban de llegar
      const ids = new Set(list.filter((o) => o.status !== 'esperando_pago').map((o) => o.id));
      if (seen.current) {
        const nuevos = [...ids].filter((id) => !seen.current!.has(id));
        if (nuevos.length) {
          setFresh(new Set(nuevos));
          beep();
        }
      }
      seen.current = ids;
      setOrders(list);
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  useEffect(() => {
    fetchMenu().then(setMenu).catch((e) => setError(String(e)));
    load();
    const channel = supabase
      .channel('barra')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, () => load())
      .subscribe();
    const poll = setInterval(load, 20_000); // respaldo si se cae el tiempo real
    return () => {
      supabase.removeChannel(channel);
      clearInterval(poll);
    };
  }, [load]);

  const act = async (fn: () => Promise<unknown>, ok?: (r: unknown) => string) => {
    try {
      const r = await fn();
      if (ok) setFlash(ok(r));
      await load();
    } catch (e) {
      setFlash(`No se pudo: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  const unpaidApp = orders.filter((o) => o.status === 'esperando_pago');

  return (
    <div style={{ display: 'grid', gap: 20 }}>
      <Scanner />
      {!!flash && (
        <div className="tarjeta fila entre">
          <span className="resultado">{flash}</span>
          <button className="ghost chico" onClick={() => setFlash('')}>
            Cerrar
          </button>
        </div>
      )}
      {!!error && <p className="alerta">Error al cargar pedidos: {error}</p>}

      <div className="columnas">
        {COLUMNS.map((col) => {
          const list = orders.filter((o) => o.status === col.status);
          return (
            <section key={col.status} className="columna">
              <h3>
                {col.title} · {list.length}
              </h3>
              {list.length === 0 && <p className="muted">Nada por aquí.</p>}
              {list.map((o) => (
                <OrderCard
                  key={o.id}
                  order={o}
                  menu={menu}
                  fresh={fresh.has(o.id)}
                  actionLabel={col.action}
                  onNext={() => col.next && act(() => moveOrder(o.id, col.next!))}
                  onPaid={() => act(() => markPaid(o.id), (r) => `Pedido #${o.number} cobrado · ${stampMessage[String(r)] ?? r}`)}
                  onCancel={() =>
                    act(
                      () => cancelOrder(o.id),
                      (r) => `Pedido #${o.number} cancelado${r === 'cancelado_recompensa_devuelta' ? ' · bebida gratis devuelta al cliente' : ''}`,
                    )
                  }
                />
              ))}
            </section>
          );
        })}
      </div>

      {unpaidApp.length > 0 && (
        <details className="tarjeta">
          <summary>
            <b>Esperando pago en la app · {unpaidApp.length}</b>{' '}
            <span className="muted">(todavía no se preparan; si el cliente no pagó, se pueden cancelar)</span>
          </summary>
          <div style={{ display: 'grid', gap: 8, marginTop: 12 }}>
            {unpaidApp.map((o) => (
              <div key={o.id} className="fila entre">
                <span>
                  #{o.number} · {o.profiles?.full_name || 'Cliente'} · {money(o.total)} · {hora(o.created_at)}
                </span>
                <ConfirmButton label="Cancelar" onConfirm={() => act(() => cancelOrder(o.id), () => `Pedido #${o.number} cancelado`)} />
              </div>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}

function OrderCard({
  order: o,
  menu,
  fresh,
  actionLabel,
  onNext,
  onPaid,
  onCancel,
}: {
  order: Order;
  menu: { items: Item[]; options: Option[] };
  fresh: boolean;
  actionLabel?: string;
  onNext: () => void;
  onPaid: () => void;
  onCancel: () => void;
}) {
  const lines = [...o.order_items].sort((a, b) => a.id - b.id);
  const owesAtBar = o.payment_method === 'barra' && !o.is_paid;
  return (
    <article className={`pedido${fresh ? ' nuevo' : ''}`}>
      <div className="fila entre">
        <span className="numero">#{o.number}</span>
        <span className="muted">{hora(o.created_at)}</span>
      </div>
      <div className="fila">
        <b>{o.profiles?.full_name || 'Cliente'}</b>
        {o.is_paid ? (
          <span className="pill pagado">Pagado{o.payment_method === 'app' ? ' en app' : ''}</span>
        ) : (
          <span className="pill porcobrar">Cobrar {money(o.total)}</span>
        )}
        {o.reward_id && <span className="pill gratis">Bebida gratis</span>}
      </div>
      <ul className="lineas">
        {lines.map((l) => {
          const item = menu.items.find((i) => i.id === l.item_id);
          const opts = menu.options
            .filter((op) => l.option_ids.includes(op.id))
            .filter((op) => !(op.is_default && op.kind === 'leche'))
            .map((op) => op.name_es);
          return (
            <li key={l.id}>
              <b>
                {l.qty} × {item?.name_es ?? `Producto ${l.item_id}`}
              </b>
              {item?.size ? ` ${item.size}` : ''}
              {l.is_reward && <span className="pill gratis"> gratis</span>}
              {opts.length > 0 && <div className="opciones">{opts.join(' · ')}</div>}
            </li>
          );
        })}
      </ul>
      {!!o.note && <div className="nota">“{o.note}”</div>}
      <div className="fila">
        {actionLabel && <button onClick={onNext}>{actionLabel}</button>}
        {owesAtBar && (
          <button className="salvia" onClick={onPaid}>
            Cobrado
          </button>
        )}
        {!(o.payment_method === 'app' && o.is_paid && o.total > 0) && <ConfirmButton label="Cancelar" onConfirm={onCancel} />}
      </div>
    </article>
  );
}

/** Botón que pide un segundo toque para confirmar (evita cancelar por error). */
function ConfirmButton({ label, onConfirm }: { label: string; onConfirm: () => void }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(t);
  }, [armed]);
  return (
    <button className="alerta chico" onClick={() => (armed ? (setArmed(false), onConfirm()) : setArmed(true))}>
      {armed ? '¿Seguro? Toca otra vez' : label}
    </button>
  );
}

/** Aviso corto cuando llega un pedido nuevo. */
function beep() {
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.2, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.4);
  } catch {
    // sin sonido si el navegador no deja
  }
}
