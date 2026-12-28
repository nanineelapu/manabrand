-- Delivery fees: Ichapuram town ₹29, everywhere else ₹49.
--
-- 0031 seeded placeholder fees of ₹79 (other towns) and ₹99 (any other place). Move exactly those placeholders to ₹49.
-- A fee the admin already changed (anything other than the 79 / 99 placeholders) is left alone.
-- Safe to run more than once.

update public.settings
set value = jsonb_set(
      jsonb_set(
        value, '{areas}',
        coalesce((
          select jsonb_agg(
                   case when a ->> 'zone' = 'outside' and (a ->> 'fee')::int = 79
                        then jsonb_set(a, '{fee}', '49'::jsonb) else a end
                   order by ord)
          from jsonb_array_elements(value -> 'areas') with ordinality as t(a, ord)
        ), '[]'::jsonb)),
      '{otherFee}',
      case when coalesce((value ->> 'otherFee')::int, 99) = 99 then '49'::jsonb else value -> 'otherFee' end)
where key = 'shipping' and jsonb_typeof(value -> 'areas') = 'array';
