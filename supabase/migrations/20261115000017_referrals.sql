-- =============================================================================
-- 0017 · REFERRAL LINKS
--  · every customer gets a short unique code (set on signup, never changes)
--  · a new shopper can land with ?ref=CODE — their profile records who sent them
--  · (0017 originally paid both sides on first paid order; superseded by 0020 — see that file for the new flow)
-- Safe to run more than once.
-- =============================================================================

alter table public.profiles add column if not exists referral_code text unique;
alter table public.profiles add column if not exists referred_by uuid references public.profiles (id) on delete set null;
create index if not exists profiles_referred_by on public.profiles (referred_by) where referred_by is not null;

-- short code from the user id: 8 chars, upper-case, URL-safe
create or replace function public.make_referral_code(p_user uuid) returns text
language sql immutable as $$
  select upper(substr(replace(p_user::text, '-', ''), 1, 8));
$$;

-- backfill existing customers with a code
update public.profiles set referral_code = public.make_referral_code(id) where referral_code is null;

-- new profiles get a code via the existing trigger pipeline (set directly in the row)
create or replace function public.set_referral_code() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.referral_code is null then new.referral_code := public.make_referral_code(new.id); end if;
  return new;
end $$;
drop trigger if exists profiles_set_referral_code on public.profiles;
create trigger profiles_set_referral_code before insert on public.profiles
  for each row execute function public.set_referral_code();

-- ---- referral ledger: one row per paid, rewarded referral (so rewards never double up)
create table if not exists public.referrals (
  id             uuid primary key default gen_random_uuid(),
  referrer_id    uuid not null references public.profiles (id) on delete cascade,
  referred_id    uuid not null references public.profiles (id) on delete cascade,
  first_order_id uuid references public.orders (id) on delete set null,
  reward_inr     int  not null default 100 check (reward_inr > 0),
  created_at     timestamptz not null default now(),
  unique (referred_id)                                          -- only ONE reward per new user
);
create index if not exists referrals_referrer on public.referrals (referrer_id, created_at desc);

alter table public.referrals enable row level security;
drop policy if exists referrals_own_read on public.referrals;
create policy referrals_own_read on public.referrals for select using (referrer_id = auth.uid() or referred_id = auth.uid());
drop policy if exists referrals_admin_read on public.referrals;
create policy referrals_admin_read on public.referrals for select using (public.is_admin());

-- ---- award on first paid order
-- Runs when an order flips to paid. If the buyer was referred AND this is their first paid order,
-- credit ₹100 to the referrer AND ₹100 to the referred (wallet_transactions, kind=refund as a reuse —
-- we keep `kind` tight, so use 'adjust' which the schema allows).
create or replace function public.award_referral(p_order uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid; v_ref uuid; v_prior int; v_reward int := 100;
begin
  select user_id into v_user from public.orders where id = p_order;
  if v_user is null then return; end if;

  -- must be a referred user
  select referred_by into v_ref from public.profiles where id = v_user;
  if v_ref is null or v_ref = v_user then return; end if;

  -- must be their FIRST paid order (so the free welcome ₹500 alone can't trigger it either)
  select count(*)::int into v_prior from public.orders where user_id = v_user and payment_status = 'paid' and id <> p_order;
  if v_prior > 0 then return; end if;

  -- insert the ledger row; ON CONFLICT silently blocks double rewards (unique on referred_id)
  insert into public.referrals (referrer_id, referred_id, first_order_id, reward_inr)
  values (v_ref, v_user, p_order, v_reward)
  on conflict (referred_id) do nothing;

  -- if the insert actually happened, credit both wallets
  if found then
    insert into public.wallet_transactions (user_id, amount, kind, note) values (v_ref,  v_reward, 'adjust', 'Referral reward');
    insert into public.wallet_transactions (user_id, amount, kind, note) values (v_user, v_reward, 'adjust', 'Welcome from a friend');
  end if;
end $$;

-- fire the reward when payment_status flips to paid
create or replace function public.orders_award_referral_trigger() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (tg_op = 'UPDATE' and new.payment_status = 'paid' and coalesce(old.payment_status, '') <> 'paid')
     or (tg_op = 'INSERT' and new.payment_status = 'paid') then
    perform public.award_referral(new.id);
  end if;
  return new;
end $$;
drop trigger if exists orders_award_referral on public.orders;
create trigger orders_award_referral after insert or update of payment_status on public.orders
  for each row execute function public.orders_award_referral_trigger();
