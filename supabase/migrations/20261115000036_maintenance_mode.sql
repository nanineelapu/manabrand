-- 0036 · MAINTENANCE MODE ("we're adding products, please wait a bit")
-- The admin switches it on/off in Admin → Settings → Maintenance. Shoppers' browsers must be able to READ this one setting (it decides which page they get),
-- so it joins the public list. It starts switched OFF.

drop policy if exists settings_public on public.settings;
create policy settings_public on public.settings for select
  using (key in ('shipping', 'payments', 'dealbox', 'promo', 'maintenance'));

insert into public.settings (key, value)
select 'maintenance', jsonb_build_object(
  'enabled', false,
  'title',   'We’re adding new products',
  'message', 'Please wait a little while — ManaBrand is getting ready with fresh fashion from local sellers. We’ll be back shortly.',
  'backAt',  ''
)
where not exists (select 1 from public.settings where key = 'maintenance');
