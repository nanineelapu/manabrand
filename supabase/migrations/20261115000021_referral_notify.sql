-- =============================================================================
-- 0021 · REFERRAL SIGN-UP → send an in-app notification to the referrer
--  Non-destructive extension of 0020. Keeps the same cash flow (referrer-only
--  ₹50, one per new user) and adds a bell notification so the referrer knows
--  without having to open the Refer page.
-- Safe to run more than once.
-- =============================================================================

create or replace function public.award_referral_signup(p_referred uuid, p_referrer uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_reward int := 50;
  v_new_name text;
begin
  if p_referred is null or p_referrer is null or p_referred = p_referrer then return; end if;
  if not exists (select 1 from public.profiles where id = p_referred) then return; end if;
  if not exists (select 1 from public.profiles where id = p_referrer) then return; end if;

  insert into public.referrals (referrer_id, referred_id, first_order_id, reward_inr)
  values (p_referrer, p_referred, null, v_reward)
  on conflict (referred_id) do nothing;

  if found then
    insert into public.wallet_transactions (user_id, amount, kind, note)
    values (p_referrer, v_reward, 'adjust', 'Referral reward');

    -- in-app notification for the referrer; bell + Recent activity on the admin/seller/customer shell
    select coalesce(nullif(full_name, ''), 'Someone') into v_new_name from public.profiles where id = p_referred;
    perform public.notify(
      p_referrer,
      'customer',
      'referral',
      '₹' || v_reward || ' earned from a referral',
      v_new_name || ' joined ManaBrand with your link — ₹' || v_reward || ' is in your wallet.'
    );
  end if;
end $$;

revoke all on function public.award_referral_signup(uuid, uuid) from public, anon;
grant execute on function public.award_referral_signup(uuid, uuid) to authenticated, service_role;
