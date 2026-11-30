import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';

import { Nav } from '@/components/Nav';
import { Session } from '@/components/Session';

import './globals.css';

export const metadata: Metadata = { title: 'Junio · Panel', description: 'Pedidos, sellos y menú de Junio y Café' };
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#F1EDE6' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Archivo:wght@400;600;800;900&display=swap" rel="stylesheet" />
      </head>
      <body>
        <Session>
          <Nav />
          <main>{children}</main>
        </Session>
      </body>
    </html>
  );
}
