-- =============================================================================
-- 0029 · "New order" alerts for admins and sellers fire when the order is real
--  · before: place_order alerted the admin and the sellers the moment an order row was created —
--    even for an online payment that was then closed, so they were told about orders that never existed.
--  · now: cash on delivery alerts straight away; an online order alerts once its payment succeeds
--    (the app calls announce_new_order after confirming the payment). It can only fire once per order.
-- Safe to run more than once.
-- =============================================================================

alter table public.orders add column if not exists new_order_alerted_at timestamptz;
update public.orders set new_order_alerted_at = created_at where new_order_alerted_at is null;

create or replace function public.announce_new_order(p_order uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_o record; v_owner uuid;
begin
  update public.orders set new_order_alerted_at = now()
   where id = p_order and new_order_alerted_at is null and status <> 'cancelled'
     and (payment_method = 'cod' or payment_status = 'paid')
  returning number, total into v_o;
  if not found then return; end if;

  perform public.notify(null, 'admin', 'order', 'New order ' || v_o.number, 'Order worth ₹' || v_o.total || ' was placed.');
  foreach v_owner in array (
    select coalesce(array_agg(distinct s.owner_id), '{}') from public.sellers s
     where s.owner_id is not null and s.id in (select oi.seller_id from public.order_items oi where oi.order_id = p_order)
  ) loop
    perform public.notify(v_owner, 'seller', 'order', 'New order ' || v_o.number, 'You have a new order to confirm.');
  end loop;
end $$;
revoke all on function public.announce_new_order(uuid) from public, anon, authenticated;
grant execute on function public.announce_new_order(uuid) to service_role;

-- place_order: same as before, but only cash on delivery announces itself here
create or replace function public.place_order(
  p_items jsonb, p_address jsonb, p_payment_method public.payment_method,
  p_coupon text default null, p_express boolean default false
) returns table (order_id uuid, order_number text, total int)
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_ship jsonb; v_free int; v_std int; v_exp int; v_cod int;
  v_subtotal int := 0; v_discount int := 0; v_shipping int := 0; v_codfee int := 0; v_expfee int := 0; v_total int;
  v_item jsonb; v_p record; v_qty int; v_color text; v_img text; v_line_price int;
  v_cp record; v_free_ship boolean := false; v_is_member boolean := false;
  v_order uuid; v_num text; v_sellers uuid[] := '{}'; v_owner uuid;
  v_color_row record;
begin
  if v_uid is null then raise exception 'Please sign in to place an order' using errcode = '28000'; end if;
  if (select status from public.profiles where id = v_uid) is distinct from 'active' then raise exception 'Your account cannot place orders'; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'Your bag is empty'; end if;
  if jsonb_array_length(p_items) > 40 then raise exception 'Too many items'; end if;
  if coalesce(p_address ->> 'name', '') = '' or coalesce(p_address ->> 'line1', '') = '' or coalesce(p_address ->> 'city', '') = ''
     or coalesce(p_address ->> 'state', '') = '' or coalesce(p_address ->> 'pincode', '') !~ '^[1-9][0-9]{5}$'
     or coalesce(p_address ->> 'phone', '') = '' then
    raise exception 'Please provide a complete delivery address';
  end if;

  select value into v_ship from public.settings where key = 'shipping';
  v_free := coalesce((v_ship ->> 'freeAbove')::int, 1499);   v_std := coalesce((v_ship ->> 'standardFee')::int, 99);
  v_exp  := coalesce((v_ship ->> 'expressFee')::int, 149);   v_cod := coalesce((v_ship ->> 'codFee')::int, 40);

  select exists (select 1 from public.dealbox_passes where user_id = v_uid and expires_at > now()) into v_is_member;

  insert into public.orders (user_id, subtotal, total, payment_method, address)
  values (v_uid, 0, 0, p_payment_method, p_address) returning id, number into v_order, v_num;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := (v_item ->> 'qty')::int;
    if v_qty is null or v_qty < 1 or v_qty > 10 then raise exception 'Invalid quantity'; end if;

    select p.id, p.name, p.price, p.seller_id, p.status, p.photo_kind into v_p
      from public.products p where p.id = (v_item ->> 'product_id')::uuid;
    if not found or v_p.status <> 'active' then raise exception 'An item in your bag is no longer available'; end if;

    v_color := nullif(v_item ->> 'color', '');
    v_line_price := v_p.price;
    v_img := null;

    -- the colour row decides which stock, price and photos apply
    if v_color is not null then
      select pc.id, pc.price into v_color_row from public.product_colors pc where pc.product_id = v_p.id and pc.name = v_color limit 1;
      if not found then raise exception '% is no longer available in %', v_p.name, v_color; end if;
    else
      select pc.id, pc.price into v_color_row from public.product_colors pc where pc.product_id = v_p.id order by pc.sort, pc.id limit 1;
      if not found then raise exception 'An item in your bag is no longer available'; end if;
    end if;

    -- atomic stock decrement for THIS colour + size: fails (and rolls everything back) if there isn't enough
    update public.product_options set stock = stock - v_qty
      where product_id = v_p.id and color_id = v_color_row.id and value = v_item ->> 'option_value' and stock >= v_qty;
    if not found then raise exception 'Not enough stock for % (% / %)', v_p.name, coalesce(v_color, 'default colour'), v_item ->> 'option_value'; end if;

    if v_color_row.price is not null then v_line_price := v_color_row.price; end if;
    select pi.url into v_img
      from public.product_images pi
     where pi.product_id = v_p.id and pi.color_id = v_color_row.id
     order by pi.is_cover desc, pi.sort limit 1;

    -- Fallback: product cover image
    if v_img is null then
      select url into v_img from public.product_images where product_id = v_p.id order by is_cover desc, sort limit 1;
    end if;

    insert into public.order_items (order_id, product_id, seller_id, name, color, option_value, qty, price, photo_kind, image_url)
    values (v_order, v_p.id, v_p.seller_id, v_p.name, v_color, v_item ->> 'option_value', v_qty, v_line_price, v_p.photo_kind, v_img);

    v_subtotal := v_subtotal + v_line_price * v_qty;
    if not (v_p.seller_id = any (v_sellers)) then v_sellers := v_sellers || v_p.seller_id; end if;
  end loop;

  if p_coupon is not null and btrim(p_coupon) <> '' then
    select * into v_cp from public.coupons
      where upper(code) = upper(btrim(p_coupon)) and status = 'active' and seller_id is null
        and (expires_at is null or expires_at >= current_date) and used_count < usage_limit
      for update;
    if not found then raise exception 'That coupon is not valid'; end if;
    if v_subtotal < v_cp.min_order then raise exception 'Add ₹% more to use %', v_cp.min_order - v_subtotal, v_cp.code; end if;
    if upper(v_cp.code) = 'WELCOME10' and exists (
        select 1 from public.orders o where o.user_id = v_uid and o.id <> v_order and o.status <> 'cancelled') then
      raise exception 'WELCOME10 is only for your first order';
    end if;
    if v_cp.type = 'percent' then v_discount := least(coalesce(v_cp.max_discount, 2147483647), round(v_subtotal * v_cp.value / 100.0)::int);
    elsif v_cp.type = 'flat' then v_discount := least(v_cp.value, v_subtotal);
    else v_free_ship := true; end if;
    update public.coupons set used_count = used_count + 1 where id = v_cp.id;
  end if;

  v_shipping := case when v_is_member or v_free_ship or (v_subtotal - v_discount) >= v_free then 0 else v_std end;
  v_expfee := case when p_express then v_exp else 0 end;
  v_codfee := case when p_payment_method = 'cod' then v_cod else 0 end;
  v_total := v_subtotal - v_discount + v_shipping + v_expfee + v_codfee;

  update public.orders set subtotal = v_subtotal, discount = v_discount, shipping_fee = v_shipping, express_fee = v_expfee,
         cod_fee = v_codfee, total = v_total, coupon_code = upper(nullif(btrim(coalesce(p_coupon, '')), ''))
   where id = v_order;
  insert into public.order_events (order_id, status, note) values (v_order, 'placed', 'Order placed successfully');

  -- "New order" alerts: cash on delivery is a real order now; an online order is announced once its payment succeeds
  -- (announce_new_order is called from the payment confirmation), so a payment that is closed never alerts anyone.
  if p_payment_method = 'cod' then perform public.announce_new_order(v_order); end if;

  return query select v_order, v_num, v_total;
end $$;
