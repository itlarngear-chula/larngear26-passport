-- Development only. Run after the house seed against a local database.
-- Wrap is personal: snapshots are made per camper by the admin "Generate"
-- action (POST /api/admin/wrap/generate). This seed only fills the staff
-- letter that every Wrap of a house shows.
INSERT INTO public.wrap_house_content (house_id, letter_text, letter_signoff, photos)
SELECT
    houses.id,
    'ขอบคุณน้อง ๆ ทุกคนที่ตั้งใจทำกิจกรรม และสร้างเสียงหัวเราะให้บ้านของเรา' || E'\n'
        || 'พี่ดีใจนะที่ได้รู้จักทุกคน และหวังว่าค่ายนี้จะเป็นอีกหนึ่งความทรงจำดี ๆ ของน้อง ๆ นะ',
    '— จากพี่ ๆ บ้าน' || houses.name,
    -- Photos (and the staff video) are added later from the admin page.
    '[]'::jsonb
FROM public.houses
ON CONFLICT (house_id) DO NOTHING;
