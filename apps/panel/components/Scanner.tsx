'use client';
// Escanear la tarjeta Junio Rewards del cliente para darle su sello.
// Funciona con la cámara de la tablet/laptop o con un lector USB (que "escribe" el código y da Enter).
import { useEffect, useRef, useState } from 'react';

import { scanQr, stampMessage } from '@/lib/datos';

export function Scanner() {
  const [on, setOn] = useState(false);
  const [manual, setManual] = useState('');
  const [result, setResult] = useState<{ text: string; ok: boolean } | null>(null);
  const busy = useRef(false);
  const last = useRef('');

  const submit = async (token: string) => {
    const t = token.trim();
    if (!t || busy.current || t === last.current) return;
    busy.current = true;
    last.current = t;
    try {
      const r = await scanQr(t);
      setResult({ text: stampMessage[r] ?? r, ok: r === 'otorgado' || r === 'recompensa' });
    } catch (e) {
      setResult({ text: `No se pudo: ${e instanceof Error ? e.message : String(e)}`, ok: false });
    } finally {
      busy.current = false;
      setTimeout(() => (last.current = ''), 3000);
    }
  };

  useEffect(() => {
    if (!on) return;
    let stop: (() => Promise<void>) | undefined;
    let cancelled = false;
    import('html5-qrcode').then(({ Html5Qrcode }) => {
      if (cancelled) return;
      const reader = new Html5Qrcode('lector');
      reader
        .start({ facingMode: 'environment' }, { fps: 10, qrbox: 240 }, (text) => submit(text), () => {})
        .then(() => {
          stop = () => reader.stop().catch(() => {});
        })
        .catch((e: unknown) => {
          setResult({ text: `No se pudo abrir la cámara: ${String(e)}`, ok: false });
          setOn(false);
        });
    });
    return () => {
      cancelled = true;
      stop?.();
    };
  }, [on]);

  return (
    <section className="tarjeta escaner">
      <div style={{ display: 'grid', gap: 10 }}>
        <h3>Tarjeta Junio Rewards</h3>
        <button onClick={() => setOn((v) => !v)}>{on ? 'Cerrar cámara' : 'Escanear QR del cliente'}</button>
        {on && <div id="lector" />}
      </div>
      <div style={{ display: 'grid', gap: 10 }}>
        <p className="muted">
          Escanea el QR que el cliente muestra en Rewards para darle su sello (máximo 1 al día). Si el pedido se cobró con
          “Cobrado”, el sello ya se dio solo.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit(manual);
            setManual('');
          }}
          className="fila"
        >
          <input placeholder="O pega / escanea aquí con lector USB" value={manual} onChange={(e) => setManual(e.target.value)} style={{ flex: 1 }} />
          <button className="ghost" disabled={!manual.trim()}>
            Dar sello
          </button>
        </form>
        {result && <p className={`resultado ${result.ok ? 'ok' : 'alerta'}`}>{result.text}</p>}
      </div>
    </section>
  );
}
