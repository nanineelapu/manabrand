-- =============================================================================
-- 0024 · PAYMENTS — confirm_payment must refuse cancelled orders
--  · the checkout flow now auto-cancels an order when the Razorpay modal is
--    dismissed or the payment fails. A race is possible: the shopper actually
--    did pay, the server-side signature check briefly failed on the client
--    callback, we cancelled the order — and then Razorpay's webhook arrives
--    with payment.captured for that same order. Without a guard, confirm_payment
--    would set payment_status='paid' on a cancelled order, which is corrupt.
--  · this migration adds the guard. If the order has already been cancelled we
--    do nothing on confirm_payment. The Razorpay dashboard still shows the
--    captured payment; the admin can refund it manually from there (or we add
--    an auto-refund hook later).
-- Safe to run more than once.
-- =============================================================================

create or replace function public.confirm_payment(p_order uuid, p_ref text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_service() then raise exception 'Not allowed' using errcode = '42501'; end if;
  -- Refuse to mark a cancelled order as paid. The webhook may fire after we
  -- auto-cancelled on dismissal; the capture stays on Razorpay's side.
  update public.orders
     set payment_status = 'paid', payment_ref = p_ref
   where id = p_order
     and payment_status <> 'paid'
     and status <> 'cancelled';
  insert into public.order_events (order_id, status, note)
    select id, status,
           case when status = 'cancelled' then 'Payment captured after cancellation — refund manually on Razorpay' else 'Payment received' end
      from public.orders where id = p_order;
end $$;
