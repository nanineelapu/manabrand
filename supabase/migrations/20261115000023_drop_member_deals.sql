-- =============================================================================
-- 0023 · MANA DEAL BOX — remove the per-product 50%-off "member deals" feature
--  · the app no longer calls apply_dealbox_member_discount after place_order
--  · orders.member_discount is left in place (harmless, always 0 going forward)
--    so historical orders that already have a value keep it
-- Safe to run more than once.
-- =============================================================================

drop function if exists public.apply_dealbox_member_discount(uuid);
