-- =============================================================================
-- 0028 · PAYMENTS — one "order confirmed" email, sent only once the order is real
--  · orders.confirmation_emailed_at : set the moment the confirmation email is claimed, so the
--    browser callback and Razorpay's webhook (both fire after a payment) can't both send it.
--  · orders.payment_email_at        : same, for the "payment not completed" email.
--  · existing orders are marked as already emailed (they got their confirmation back then).
--  · cancel_order now also accepts the server (service role) — the stale-payment cron calls it
--    without a signed-in user and was being refused with "Order not found".
-- Safe to run more than once.
-- =============================================================================

alter table public.orders add column if not exists confirmation_emailed_at timestamptz;
alter table public.orders add column if not exists payment_email_at timestamptz;

update public.orders set confirmation_emailed_at = created_at where confirmation_emailed_at is null;

create or replace function public.cancel_order(p_order uuid, p_reason text default null) returns void
language plpgsql security definer set search_path = public as $$
declare v_o record; v_admin boolean := public.is_admin() or public.is_service();
begin
  select * into v_o from public.orders where id = p_order for update;
  if not found then raise exception 'Order not found'; end if;
  if not v_admin and v_o.user_id is distinct from auth.uid() then raise exception 'Order not found'; end if;
  if v_o.status not in ('placed', 'confirmed') and not (v_admin and v_o.status = 'packed') then
    raise exception 'This order can no longer be cancelled';
  end if;

  update public.product_options po set stock = po.stock + oi.qty
    from public.order_items oi
   where oi.order_id = p_order and po.product_id = oi.product_id and po.value = oi.option_value
     and po.color_id = coalesce(
           (select pc.id from public.product_colors pc where pc.product_id = oi.product_id and pc.name = oi.color),
           (select pc.id from public.product_colors pc where pc.product_id = oi.product_id order by pc.sort, pc.id limit 1));

  update public.orders set status = 'cancelled',
         payment_status = case when payment_status = 'paid' then 'refunded' else payment_status end
   where id = p_order;
  insert into public.order_events (order_id, status, note)
  values (p_order, 'cancelled', coalesce(nullif(btrim(p_reason), ''), 'Cancelled') || case when v_o.payment_status = 'paid' then ' — refund initiated' else '' end);
  perform public.notify(null, 'admin', 'order', 'Order ' || v_o.number || ' cancelled', coalesce(p_reason, 'No reason given'));
end $$;
