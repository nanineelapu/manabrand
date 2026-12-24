-- =============================================================================
-- 0026 · STOCK PER COLOUR + SIZE
--  Until now stock was one number per size for the whole product, so Black and
--  White always showed the same sizes and shared one pool. Now every row of
--  product_options belongs to a colour: product + colour + size = one stock count.
--
--  Existing stock is not split guesswork: for every product the current numbers
--  move to its FIRST colour and the other colours start at 0, so nothing can be
--  oversold. Re-enter stock for the other colours in the admin (Stock grid).
--
--  · product_options.color_id (required) + unique (product, colour, size)
--  · place_order takes stock from the chosen colour + size
--  · cancel_order gives it back to the same colour + size
--  · stock_alerts remember the colour too
-- Safe to run more than once.
-- =============================================================================

alter table public.product_options add column if not exists color_id uuid references public.product_colors (id) on delete cascade;

-- a product that has sizes but no colour yet gets a "Standard" colour
insert into public.product_colors (product_id, name, hex, sort)
select distinct po.product_id, 'Standard', '#d9d3c7', 0
  from public.product_options po
 where not exists (select 1 from public.product_colors pc where pc.product_id = po.product_id)
on conflict (product_id, name) do nothing;

-- drop the old "one row per product + size" rule (whatever it was named)
do $$
declare c record;
begin
  for c in
    select con.conname
      from pg_constraint con
     where con.conrelid = 'public.product_options'::regclass and con.contype = 'u'
       and (select array_agg(att.attname order by att.attname) from pg_attribute att
             where att.attrelid = con.conrelid and att.attnum = any (con.conkey)) = array['product_id', 'value']::name[]
  loop
    execute format('alter table public.product_options drop constraint %I', c.conname);
  end loop;
end $$;

-- existing stock -> the product's first colour
update public.product_options po set color_id = fc.id
  from (select distinct on (product_id) product_id, id from public.product_colors order by product_id, sort, id) fc
 where po.color_id is null and fc.product_id = po.product_id;

-- every other colour gets a row for every size, starting at 0
insert into public.product_options (product_id, color_id, value, stock, sort)
select s.product_id, pc.id, s.value, 0, s.sort
  from (select distinct on (product_id, value) product_id, value, sort from public.product_options order by product_id, value, sort) s
  join public.product_colors pc on pc.product_id = s.product_id
 where not exists (select 1 from public.product_options x where x.product_id = s.product_id and x.color_id = pc.id and x.value = s.value);

-- a size inserted without a colour (seed scripts, old tools) lands on the product's first colour
create or replace function public.product_options_default_color() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.color_id is null then
    select id into new.color_id from public.product_colors where product_id = new.product_id order by sort, id limit 1;
  end if;
  return new;
end $$;
drop trigger if exists product_options_default_color on public.product_options;
create trigger product_options_default_color before insert on public.product_options
  for each row execute function public.product_options_default_color();

alter table public.product_options alter column color_id set not null;
create unique index if not exists product_options_variant_key on public.product_options (product_id, color_id, value);

-- back-in-stock alerts: which colour was the shopper waiting for ('' = any)
alter table public.stock_alerts add column if not exists color text not null default '';
do $$
declare c record;
begin
  for c in
    select con.conname
      from pg_constraint con
     where con.conrelid = 'public.stock_alerts'::regclass and con.contype = 'u'
       and (select array_agg(att.attname order by att.attname) from pg_attribute att
             where att.attrelid = con.conrelid and att.attnum = any (con.conkey)) = array['email', 'option_value', 'product_id']::name[]
  loop
    execute format('alter table public.stock_alerts drop constraint %I', c.conname);
  end loop;
end $$;
create unique index if not exists stock_alerts_variant_key on public.stock_alerts (product_id, color, option_value, email);

-- cancelling an order gives the units back to the same colour + size
create or replace function public.cancel_order(p_order uuid, p_reason text default null) returns void
language plpgsql security definer set search_path = public as $$
declare v_o record; v_admin boolean := public.is_admin();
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

-- place_order: stock comes from the chosen colour + size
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

  perform public.notify(null, 'admin', 'order', 'New order ' || v_num, 'Order worth ₹' || v_total || ' was placed.');
  foreach v_owner in array (select coalesce(array_agg(owner_id), '{}') from public.sellers where id = any (v_sellers) and owner_id is not null) loop
    perform public.notify(v_owner, 'seller', 'order', 'New order ' || v_num, 'You have a new order to confirm.');
  end loop;

  return query select v_order, v_num, v_total;
end $$;
