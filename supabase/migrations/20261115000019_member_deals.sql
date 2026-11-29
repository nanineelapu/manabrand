-- =============================================================================
-- 0019 · MANA DEAL BOX — MEMBER DEALS
--  · the admin picks a set of products and a discount %; active members get that
--    discount automatically at checkout
--  · the discount is applied AFTER place_order has sized the order normally, so
--    no change to the big place_order function is needed; it stays simple
--  · adds orders.member_discount for the audit trail and to keep the function
--    idempotent (a double call does nothing the second time)
-- Safe to run more than once. Needs 0016 (dealbox_passes) + the dealbox settings row.
-- =============================================================================

alter table public.orders add column if not exists member_discount int not null default 0 check (member_discount >= 0);

create or replace function public.apply_dealbox_member_discount(p_order uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid; v_db jsonb; v_pct int; v_ids jsonb; v_already int;
  v_item record; v_new_price int; v_total_discount int := 0;
  v_subtotal int; v_discount int; v_ship int; v_exp int; v_cod int; v_wallet int;
begin
  select user_id, member_discount, subtotal, discount, shipping_fee, express_fee, cod_fee, wallet_used
    into v_user, v_already, v_subtotal, v_discount, v_ship, v_exp, v_cod, v_wallet
    from public.orders where id = p_order;
  if v_user is null then return; end if;
  if v_already > 0 then return; end if;                                   -- idempotent: already discounted

  -- the shopper must have an active pass
  if not exists (select 1 from public.dealbox_passes where user_id = v_user and expires_at > now()) then return; end if;

  -- read admin settings
  select value into v_db from public.settings where key = 'dealbox';
  if v_db is null then return; end if;
  v_pct := greatest(1, least(90, coalesce((v_db ->> 'memberDiscountPct')::int, 50)));
  v_ids := v_db -> 'memberDealIds';
  if v_ids is null or jsonb_typeof(v_ids) <> 'array' or jsonb_array_length(v_ids) = 0 then return; end if;

  -- for each qualifying order_item: lower its price and track how much we took off
  for v_item in
    select oi.id, oi.product_id, oi.price, oi.qty
      from public.order_items oi
     where oi.order_id = p_order
       and exists (select 1 from jsonb_array_elements_text(v_ids) t where t.value = oi.product_id::text)
  loop
    v_new_price := greatest(1, round(v_item.price * (1 - v_pct::numeric / 100))::int);
    if v_new_price < v_item.price then
      v_total_discount := v_total_discount + (v_item.price - v_new_price) * v_item.qty;
      update public.order_items set price = v_new_price where id = v_item.id;
    end if;
  end loop;

  if v_total_discount <= 0 then return; end if;

  -- recalculate order totals: the member discount lowers the subtotal (and therefore the order total).
  -- Wallet / coupon / shipping remain as place_order decided — shoppers should not lose those.
  update public.orders
     set subtotal = greatest(0, subtotal - v_total_discount),
         member_discount = v_total_discount,
         total = greatest(0, total - v_total_discount)
   where id = p_order;
end $$;

revoke all on function public.apply_dealbox_member_discount(uuid) from public, anon;
grant execute on function public.apply_dealbox_member_discount(uuid) to authenticated, service_role;
