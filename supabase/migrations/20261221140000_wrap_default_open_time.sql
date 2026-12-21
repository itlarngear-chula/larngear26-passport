-- IT-102: the Wrap opens to campers at Day 3 23:59 (24 December 2026, Asia/Bangkok).
-- Only fills in settings an Admin has not touched yet; Admin can still change them.
UPDATE public.wrap_settings
SET is_open = true,
    opens_at = '2026-12-24 23:59:00+07'
WHERE id = 1
  AND is_open = false
  AND opens_at IS NULL;
