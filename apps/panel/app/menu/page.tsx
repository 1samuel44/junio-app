'use client';
// Menú: marcar agotado (barista o dueño) y cambiar precios (solo dueño).
// Lo agotado desaparece del carrito de los clientes en cuanto se guarda.
import { useEffect, useState } from 'react';

import { useStaff } from '@/components/Session';
import { fetchMenu, type Category, type Item, type Option } from '@/lib/datos';
import { check, money, supabase } from '@/lib/supabase';

export default function Menu() {
  const staff = useStaff();
  const owner = staff.role === 'dueno';
  const [data, setData] = useState<{ categories: Category[]; items: Item[]; options: Option[] } | null>(null);
  const [msg, setMsg] = useState('');

  const load = () => fetchMenu().then(setData).catch((e) => setMsg(String(e)));
  useEffect(() => {
    load();
  }, []);

  const save = async (label: string, fn: () => PromiseLike<{ data: unknown; error: { message: string } | null }>) => {
    try {
      check(await fn());
      setMsg(`${label} ✓`);
      await load();
    } catch (e) {
      setMsg(`No se pudo guardar: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  if (!data) return <p className="muted">{msg || 'Cargando menú…'}</p>;

  return (
    <div style={{ display: 'grid', gap: 20 }}>
      <div className="fila entre">
        <h1>Menú</h1>
        {!!msg && <span className="resultado">{msg}</span>}
      </div>
      {!owner && <p className="muted">Puedes marcar productos como agotados. Los precios solo los cambia el dueño.</p>}
      {data.categories.map((c) => (
        <section key={c.id} style={{ display: 'grid', gap: 8 }}>
          <h3>{c.name_es}</h3>
          <table>
            <thead>
              <tr>
                <th>Producto</th>
                <th>Precio</th>
                <th>Disponible</th>
              </tr>
            </thead>
            <tbody>
              {data.items
                .filter((i) => i.category_id === c.id)
                .map((i) => (
                  <tr key={i.id}>
                    <td>
                      <b>{i.name_es}</b> <span className="muted">{i.size}</span>
                    </td>
                    <td>
                      {owner ? (
                        <PriceInput
                          value={i.base_price}
                          onSave={(v) => save(`${i.name_es}: ${money(v)}`, () => supabase.from('menu_items').update({ base_price: v }).eq('id', i.id).select())}
                        />
                      ) : (
                        money(i.base_price)
                      )}
                    </td>
                    <td>
                      <button
                        className={`switch${i.is_available ? ' on' : ''}`}
                        aria-label={i.is_available ? 'Disponible' : 'Agotado'}
                        onClick={() =>
                          save(`${i.name_es}: ${i.is_available ? 'agotado' : 'disponible'}`, () =>
                            supabase.from('menu_items').update({ is_available: !i.is_available }).eq('id', i.id).select(),
                          )
                        }
                      />{' '}
                      <span className={i.is_available ? 'ok' : 'alerta'}>{i.is_available ? 'Disponible' : 'Agotado'}</span>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </section>
      ))}

      {owner && (
        <section style={{ display: 'grid', gap: 8 }}>
          <h3>Precio de opciones (leches, extras)</h3>
          <p className="muted">Cambia el precio extra en todas las bebidas que tienen esa opción.</p>
          <table>
            <tbody>
              {uniqueOptions(data.options).map(([name, price]) => (
                <tr key={name}>
                  <td>
                    <b>{name}</b>
                  </td>
                  <td>
                    <PriceInput
                      value={price}
                      onSave={(v) =>
                        save(`${name}: +${money(v)}`, () =>
                          supabase.from('item_options').update({ price_delta: v }).eq('name_es', name).in('kind', ['leche', 'extra']).select(),
                        )
                      }
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}

function uniqueOptions(opts: Option[]): [string, number][] {
  const m = new Map<string, number>();
  for (const o of opts) if ((o.kind === 'leche' || o.kind === 'extra') && !m.has(o.name_es)) m.set(o.name_es, o.price_delta);
  return [...m.entries()];
}

function PriceInput({ value, onSave }: { value: number; onSave: (v: number) => void }) {
  const [v, setV] = useState(String(value));
  useEffect(() => setV(String(value)), [value]);
  const n = Number(v);
  const changed = v !== String(value) && Number.isFinite(n) && n >= 0;
  return (
    <form
      className="fila"
      onSubmit={(e) => {
        e.preventDefault();
        if (changed) onSave(n);
      }}
    >
      <input type="number" min={0} step={5} value={v} onChange={(e) => setV(e.target.value)} />
      {changed && <button className="chico">Guardar</button>}
    </form>
  );
}
