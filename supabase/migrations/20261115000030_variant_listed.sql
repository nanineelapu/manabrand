-- A colour variant can be shown as its own card in the shop listing (category / shop / search pages),
-- with its own name, price and photo. Off by default: only the product's main card shows.
alter table public.product_colors add column if not exists listed boolean not null default false;
