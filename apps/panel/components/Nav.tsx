'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { supabase } from '@/lib/supabase';

import { useStaff } from './Session';

const LINKS = [
  { href: '/barra/', label: 'Barra' },
  { href: '/menu/', label: 'Menú' },
  { href: '/beans/', label: 'Guest Beans' },
];

export function Nav() {
  const staff = useStaff();
  const path = usePathname();
  return (
    <header className="nav">
      <img src="/logo-negro.png" alt="Junio" height={34} />
      <nav>
        {LINKS.map((l) => (
          <Link key={l.href} href={l.href} className={path?.startsWith(l.href.slice(0, -1)) ? 'activo' : ''}>
            {l.label}
          </Link>
        ))}
      </nav>
      <div className="quien">
        <span>
          {staff.name || 'Personal'} · {staff.role === 'dueno' ? 'Dueño' : 'Barista'}
        </span>
        <button className="ghost chico" onClick={() => supabase.auth.signOut()}>
          Salir
        </button>
      </div>
    </header>
  );
}
