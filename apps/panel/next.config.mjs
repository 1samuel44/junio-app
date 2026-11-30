// El panel es una página estática: todo corre en el navegador y habla directo con Supabase.
// Las reglas (quién puede mover pedidos, precios, sellos) viven en la base de datos (RLS y funciones).
/** @type {import('next').NextConfig} */
export default { output: 'export', trailingSlash: true, images: { unoptimized: true } };
