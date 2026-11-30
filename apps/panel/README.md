# Junio · panel y modo barra

Página web para la barra (laptop o tablet) y para el dueño. Usa la misma base de Supabase que la app.

- **Barra:** pedidos en vivo en tres columnas (Recibidos → Preparando → Listos). Suena un aviso cuando llega uno nuevo.
  - **Cobrado:** para pedidos de "Pagar en la barra". Marca el pedido pagado y da el sello.
  - **Cancelar:** pide un segundo toque. Si el pedido usó la bebida gratis, se la devuelve al cliente. Un pedido ya pagado en la app no se cancela aquí: el reembolso se hace en Mercado Pago.
  - **Escanear QR:** con la cámara o con un lector USB. Da el sello del día a quien compró sin pedir en la app.
  - Los pedidos "Esperando pago en la app" quedan aparte: no se preparan hasta que Mercado Pago confirma.
- **Menú:** marcar agotado (barista o dueño). Cambiar precios de productos y de leches/extras (solo dueño).
- **Guest Beans:** publicar el café invitado del mes que sale en el inicio de la app.

Solo entra el personal: el perfil debe tener `role` = `barista` o `dueno` en la tabla `profiles`. El panel no crea cuentas: la persona primero entra una vez a la app de clientes con su correo.

## Probarlo

```bash
cd apps/panel
npm install
npm run dev     # http://localhost:3001
npm run build   # genera la página estática en out/
```

Las reglas (quién mueve pedidos, cancela o da sellos) están en `supabase/migrations/` (`move_order`, `cancel_order`, `mark_order_paid`, `scan_qr`).
