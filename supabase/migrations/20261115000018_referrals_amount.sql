-- =============================================================================
-- 0018 · REFERRAL REWARD → ₹50 (business decision)
--  · updates the default and the award function so every new reward is ₹50 each side
--  · already-granted rows are not touched (so books stay accurate)
-- Safe to run more than once. Needs 0017 first.
-- =============================================================================

alter table public.referrals alter column reward_inr set default 50;

create or replace function public.award_referral(p_order uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid; v_ref uuid; v_prior int; v_reward int := 50;
begin
  select user_id into v_user from public.orders where id = p_order;
  if v_user is null then return; end if;

  select referred_by into v_ref from public.profiles where id = v_user;
  if v_ref is null or v_ref = v_user then return; end if;

  -- the shopper's first paid order only
  select count(*)::int into v_prior from public.orders where user_id = v_user and payment_status = 'paid' and id <> p_order;
  if v_prior > 0 then return; end if;

  insert into public.referrals (referrer_id, referred_id, first_order_id, reward_inr)
  values (v_ref, v_user, p_order, v_reward)
  on conflict (referred_id) do nothing;

  if found then
    insert into public.wallet_transactions (user_id, amount, kind, note) values (v_ref,  v_reward, 'adjust', 'Referral reward');
    insert into public.wallet_transactions (user_id, amount, kind, note) values (v_user, v_reward, 'adjust', 'Welcome from a friend');
  end if;
end $$;
