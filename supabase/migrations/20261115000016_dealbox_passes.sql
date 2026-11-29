-- =============================================================================
-- 0016 · MANA DEAL BOX PASSES
--  · one row per paid pass; pass is active while now() < expires_at
--  · plan: monthly | quarterly | yearly
--  · the server (service role) inserts rows after Razorpay confirms payment
-- Safe to run more than once.
-- =============================================================================

create table if not exists public.dealbox_passes (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles (id) on delete cascade,
  plan         text not null check (plan in ('monthly', 'quarterly', 'yearly')),
  amount       int  not null check (amount > 0),              -- price paid in ₹
  started_at   timestamptz not null default now(),
  expires_at   timestamptz not null,
  payment_id   text,                                          -- Razorpay payment id
  rzp_order_id text,                                          -- Razorpay order id (for lookups)
  created_at   timestamptz not null default now()
);

create index if not exists dealbox_passes_user on public.dealbox_passes (user_id, expires_at desc);
create unique index if not exists dealbox_passes_payment on public.dealbox_passes (payment_id) where payment_id is not null;

alter table public.dealbox_passes enable row level security;
drop policy if exists dealbox_own_read on public.dealbox_passes;
create policy dealbox_own_read on public.dealbox_passes for select using (user_id = auth.uid());
drop policy if exists dealbox_admin_read on public.dealbox_passes;
create policy dealbox_admin_read on public.dealbox_passes for select using (public.is_admin());
-- no insert/update/delete policies: rows are written only by the server (service role) after Razorpay confirms

-- helper: is this shopper a current member?
create or replace function public.dealbox_is_member(p_user uuid default auth.uid()) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.dealbox_passes where user_id = p_user and expires_at > now());
$$;
