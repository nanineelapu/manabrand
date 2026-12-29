-- 0033 · SALE POPUP on the home page
-- The popup's wording, offer, button, delay and dates live in settings.promo and are edited by the admin in
-- Admin → Settings → Sale popup. Shoppers' browsers need to be able to READ that one setting, so it joins the public list.
-- A New Year popup is added to start with (only if nothing is saved yet); it stops showing by itself after 5 Jan 2027.

drop policy if exists settings_public on public.settings;
create policy settings_public on public.settings for select
  using (key in ('shipping', 'payments', 'dealbox', 'promo'));

insert into public.settings (key, value)
select 'promo', jsonb_build_object(
  'enabled',   true,
  'theme',     'newyear',
  'eyebrow',   'New Year Sale',
  'big',       '50% OFF',
  'title',     'Happy New Year from ManaBrand!',
  'subtitle',  'Start the year in style — up to 50% off on men’s and women’s fashion. Limited time only.',
  'cta',       'Click here to buy',
  'href',      '/sale',
  'delaySec',  3,
  'frequency', 'session',
  'startsOn',  '',
  'endsOn',    '2027-01-05'
)
where not exists (select 1 from public.settings where key = 'promo');
