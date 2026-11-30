'use client';
// Guest Beans del mes: el café invitado que sale en el inicio de la app.
import { useEffect, useState } from 'react';

import { check, supabase } from '@/lib/supabase';

type Beans = { id: number; roaster: string; origin: string; notes_es: string; notes_en: string; starts_on: string; is_active: boolean };

const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Mazatlan' });

export default function GuestBeans() {
  const [list, setList] = useState<Beans[]>([]);
  const [form, setForm] = useState({ roaster: '', origin: '', notes_es: '', notes_en: '', starts_on: today() });
  const [msg, setMsg] = useState('');

  const load = async () => {
    const rows = check(await supabase.from('guest_beans').select('*').order('starts_on', { ascending: false }).limit(12)) as Beans[];
    setList(rows);
  };
  useEffect(() => {
    load().catch((e) => setMsg(String(e)));
  }, []);

  const publish = async () => {
    try {
      // Solo uno activo: el nuevo reemplaza al anterior en la app
      check(await supabase.from('guest_beans').update({ is_active: false }).eq('is_active', true).select());
      check(await supabase.from('guest_beans').insert({ ...form, is_active: true }).select());
      setMsg('Publicado ✓ Ya sale en la app.');
      setForm({ roaster: '', origin: '', notes_es: '', notes_en: '', starts_on: today() });
      await load();
    } catch (e) {
      setMsg(`No se pudo guardar: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const active = list.find((b) => b.is_active);

  return (
    <div style={{ display: 'grid', gap: 20, maxWidth: 720 }}>
      <h1>Guest Beans del mes</h1>
      {active ? (
        <div className="tarjeta">
          <h3>En la app ahora</h3>
          <h2>
            {active.roaster} · {active.origin}
          </h2>
          <p>{active.notes_es}</p>
          <p className="muted">Desde {active.starts_on}</p>
        </div>
      ) : (
        <p className="muted">No hay Guest Beans activo.</p>
      )}

      <form
        className="tarjeta"
        onSubmit={(e) => {
          e.preventDefault();
          publish();
        }}
      >
        <h3>Nuevo Guest Beans</h3>
        <input placeholder="Tostador (ej. Café Tal)" value={form.roaster} onChange={set('roaster')} required />
        <input placeholder="Origen (ej. Veracruz, Coatepec)" value={form.origin} onChange={set('origin')} required />
        <textarea placeholder="Notas en español (ej. chocolate, naranja, panela)" value={form.notes_es} onChange={set('notes_es')} rows={2} />
        <textarea placeholder="Notas en inglés (opcional)" value={form.notes_en} onChange={set('notes_en')} rows={2} />
        <label className="fila">
          Desde <input type="date" value={form.starts_on} onChange={set('starts_on')} style={{ width: 'auto' }} />
        </label>
        <button disabled={!form.roaster.trim() || !form.origin.trim()}>Publicar en la app</button>
        {!!msg && <p className="resultado">{msg}</p>}
      </form>

      {list.length > 1 && (
        <section>
          <h3>Anteriores</h3>
          <ul>
            {list
              .filter((b) => !b.is_active)
              .map((b) => (
                <li key={b.id}>
                  {b.starts_on} · {b.roaster} · {b.origin}
                </li>
              ))}
          </ul>
        </section>
      )}
    </div>
  );
}
