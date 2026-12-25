-- Each colour variant can have its own product name (blank = the product's name).
alter table public.product_colors add column if not exists title text;

-- Orders keep the name the customer saw: when the line's colour has its own name, store that one.
create or replace function public.order_items_variant_name() returns trigger
language plpgsql security definer set search_path = public as $$
declare t text;
begin
  if new.color is not null then
    select nullif(btrim(pc.title), '') into t
      from public.product_colors pc
     where pc.product_id = new.product_id and pc.name = new.color
     limit 1;
    if t is not null then new.name := t; end if;
  end if;
  return new;
end $$;

drop trigger if exists order_items_variant_name on public.order_items;
create trigger order_items_variant_name before insert on public.order_items
  for each row execute function public.order_items_variant_name();
