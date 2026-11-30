-- Etapa 4 (modo barra): mover pedidos y cancelarlos desde el panel.

-- Mueve un pedido al siguiente estado (o a uno elegido). Solo personal.
-- Un pedido "Pagar en la app" que sigue esperando pago no se puede preparar.
create or replace function move_order(p_order uuid, p_status order_status)
returns order_status language plpgsql security definer set search_path = public as $$
declare v_order orders;
begin
  if not is_staff() then raise exception 'solo personal'; end if;
  select * into v_order from orders where id = p_order for update;
  if not found then raise exception 'pedido no existe'; end if;
  if v_order.status in ('entregado', 'cancelado') then raise exception 'el pedido ya se cerró'; end if;
  if p_status = 'cancelado' then raise exception 'usa cancel_order'; end if;
  if v_order.status = 'esperando_pago' then raise exception 'el pedido espera el pago en la app'; end if;
  update orders set status = p_status,
                    ready_at = case when p_status = 'listo' then now() else ready_at end
   where id = p_order;
  return p_status;
end $$;

-- Cancela un pedido. Si usó la bebida gratis, la devuelve a la tarjeta del cliente.
-- No se puede cancelar un pedido ya pagado en la app (eso es un reembolso en Mercado Pago).
create or replace function cancel_order(p_order uuid)
returns text language plpgsql security definer set search_path = public as $$
declare v_order orders;
begin
  if not is_staff() then raise exception 'solo personal'; end if;
  select * into v_order from orders where id = p_order for update;
  if not found then raise exception 'pedido no existe'; end if;
  if v_order.status in ('entregado', 'cancelado') then raise exception 'el pedido ya se cerró'; end if;
  if v_order.payment_method = 'app' and v_order.is_paid and v_order.total > 0 then
    raise exception 'pagado en la app: haz el reembolso en Mercado Pago';
  end if;
  update orders set status = 'cancelado' where id = p_order;
  if v_order.reward_id is not null then
    update rewards set redeemed_at = null, order_id = null where id = v_order.reward_id;
    return 'cancelado_recompensa_devuelta';
  end if;
  return 'cancelado';
end $$;

revoke execute on function move_order(uuid, order_status), cancel_order(uuid) from public, anon;
grant execute on function move_order(uuid, order_status), cancel_order(uuid) to authenticated;

-- La barra escucha los pedidos nuevos y los cambios de estado en tiempo real (ya publicados),
-- y necesita leer el nombre del cliente (RLS perfil_propio ya permite al personal).
