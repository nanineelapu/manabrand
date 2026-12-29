-- 0034 · the New Year sale popup gets its photo (a row of clothes on white racks, file public/promo/new-year-sale.jpg).
-- Only fills it in when the popup has no photo yet; a photo the admin uploads later is never overwritten.
update public.settings
   set value = value || jsonb_build_object('image', '/promo/new-year-sale.jpg')
 where key = 'promo' and coalesce(value ->> 'image', '') = '';
