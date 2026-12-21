-- Badge titles, art and order from the final design.
-- Booths are matched by their old abbreviation, since the live booths were
-- created with random ids, not the fixed ids the seed uses. Each booth keeps
-- its id, QR token and manual code, so badges campers already collected stay
-- linked and printed QR codes keep working. The title,
-- abbreviation, image and booth number change. Numbers follow the order the
-- passport card shows the stamps in.
-- The unique number constraint is dropped for the swap, since a row-by-row
-- update would briefly give two booths the same number.
ALTER TABLE public.badge_booths DROP CONSTRAINT badge_booths_number_key;

UPDATE public.badge_booths AS b
SET
    number = v.number,
    name = v.name,
    abbreviation = v.abbreviation,
    badge_image = v.badge_image
FROM (VALUES
    ('NANO', 1, 'มองไม่เห็นแต่มีอยู่จริง', 'Nano', '/images/badges/booths/nano.webp'),
    ('CP&CEDT', 2, 'ภาคอะไรน้ำลายเต็มพื้น', 'CP&CEDT', '/images/badges/booths/cp-cedt.webp'),
    ('CE', 3, 'ปูนไม่แห้งห้ามกลับ', 'CE', '/images/badges/booths/ce.webp'),
    ('ICE', 4, 'สัญญาณดีแต่ไม่มีคนคุย', 'ICE', '/images/badges/booths/ice.webp'),
    ('IE', 5, 'Optimize ทุกอย่างยกเว้นเวลานอน', 'IE', '/images/badges/booths/ie.webp'),
    ('WATER', 6, 'คนค้าชิปสาขาสามย่าน', 'Semi', '/images/badges/booths/semi.webp'),
    ('SV', 7, 'รู้ทุกพิกัดยกเว้นใจเธอ', 'SV', '/images/badges/booths/sv.webp'),
    ('MN', 8, 'สายมู(ดู)หิน', 'GE', '/images/badges/booths/ge.webp'),
    ('PE', 9, 'สุดต่านบ่อน้ำมัน', 'PE', '/images/badges/booths/pe.webp'),
    ('ME', 10, 'ซ่อมเครื่องได้แต่ซ่อมใจคงจะไม่ไหว', 'ME&AE', '/images/badges/booths/me-ae.webp'),
    ('MT', 11, 'ชาวร็อก(โลหะ)ชั้น 16', 'Metal', '/images/badges/booths/metal.webp'),
    ('ADME', 12, 'ปั้น 3D จนตาแฉะ', 'ADME', '/images/badges/booths/adme.webp'),
    ('AERO', 13, 'ชีวิตติดปีกแต่ตังค์ติดดิน', 'Aero', '/images/badges/booths/aero.webp'),
    ('NUC', 14, 'เรืองแสงในที่มืด', 'NE', '/images/badges/booths/ne.webp'),
    ('CHE', 15, 'เคมีตรงกันแค่ในบีกเกอร์', 'Che&ChPE', '/images/badges/booths/che-chpe.webp'),
    ('ENV', 16, 'รักษ์โลกแล้วขอรักเธอบ้างสิ', 'Envi', '/images/badges/booths/envi.webp'),
    ('AUTO', 17, 'ผู้สร้าง Skynet ตึก 100', 'ROBOT', '/images/badges/booths/robot.webp'),
    ('EE', 18, 'ช็อตฟีล 300V', 'EE', '/images/badges/booths/ee.webp')
) AS v (old_abbreviation, number, name, abbreviation, badge_image)
WHERE b.abbreviation = v.old_abbreviation;

-- Stop if any booth was not renamed, rather than leave the old data in place
-- without an error. An empty table (a fresh database before seeding) and a
-- table the new seed already filled both pass.
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM public.badge_booths
        WHERE abbreviation NOT IN (
            'Nano', 'CP&CEDT', 'CE', 'ICE', 'IE', 'Semi', 'SV', 'GE', 'PE',
            'ME&AE', 'Metal', 'ADME', 'Aero', 'NE', 'Che&ChPE', 'Envi', 'ROBOT', 'EE'
        )
    ) THEN
        RAISE EXCEPTION 'Some badge booths still have an old abbreviation';
    END IF;
END
$$;

ALTER TABLE public.badge_booths
    ADD CONSTRAINT badge_booths_number_key UNIQUE (number);
