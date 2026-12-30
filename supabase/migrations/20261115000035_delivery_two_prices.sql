-- 0035 · DELIVERY HAS TWO PRICES: Ichapuram, and every other city / village
-- The long list of villages is gone. settings.shipping.areas keeps only the local area (Ichapuram, with whatever fee the admin has set);
-- any other place pays settings.shipping.otherFee, which the shopper triggers by typing their city / village in the address.
-- place_order already charges otherFee for a place that is not in the list, so nothing else changes. Edit both fees in Admin → Settings → Shipping.

update public.settings
   set value = jsonb_set(
         value, '{areas}',
         coalesce(
           (select jsonb_build_array(x) from jsonb_array_elements(value -> 'areas') x where x ->> 'zone' = 'town' limit 1),
           (select jsonb_build_array(x) from jsonb_array_elements(value -> 'areas') x limit 1),
           '[{"name":"Ichapuram","zone":"town","fee":29}]'::jsonb)
       )
 where key = 'shipping' and jsonb_typeof(value -> 'areas') = 'array';
