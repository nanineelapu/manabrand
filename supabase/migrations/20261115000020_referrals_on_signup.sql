-- =============================================================================
-- 0020 · REFERRAL REWARD ON SIGN-UP (referrer only)
--  Business decision:
--    · the referrer gets ₹50 the moment their friend signs up with the code
--      (no need for the friend to place an order first)
--    · the new friend gets nothing extra — only the usual ₹500 welcome credit
--      that every new customer already receives
--    · still one reward per new user: the ledger stays unique on referred_id
--
--  What changes from 0017 + 0018:
--    · drop the order-paid trigger and its function
--    · replace public.award_referral(p_order uuid)  with
--      public.award_referral_signup(p_referred uuid, p_referrer uuid)
--    · drop the "Welcome from a friend" wallet row — referred user gets only
--      the welcome ₹500 the signup trigger already grants
-- Safe to run more than once. Previously-awarded rows are kept as-is.
-- =============================================================================

drop trigger  if exists orders_award_referral on public.orders;
drop function if exists public.orders_award_referral_trigger();
drop function if exists public.award_referral(uuid);

-- Granted by the server right after a new customer is linked to a referrer.
-- `security definer` so it can insert into the ledger + wallet from a plain signed-in context.
create or replace function public.award_referral_signup(p_referred uuid, p_referrer uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_reward int := 50;
begin
  if p_referred is null or p_referrer is null or p_referred = p_referrer then return; end if;
  -- both parties must actually exist as customers
  if not exists (select 1 from public.profiles where id = p_referred) then return; end if;
  if not exists (select 1 from public.profiles where id = p_referrer) then return; end if;

  -- one reward per new user ever
  insert into public.referrals (referrer_id, referred_id, first_order_id, reward_inr)
  values (p_referrer, p_referred, null, v_reward)
  on conflict (referred_id) do nothing;

  -- only pay the referrer if the insert actually happened
  if found then
    insert into public.wallet_transactions (user_id, amount, kind, note)
    values (p_referrer, v_reward, 'adjust', 'Referral reward');
  end if;
end $$;

revoke all on function public.award_referral_signup(uuid, uuid) from public, anon;
grant execute on function public.award_referral_signup(uuid, uuid) to authenticated, service_role;
