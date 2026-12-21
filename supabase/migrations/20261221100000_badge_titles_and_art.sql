-- Badge titles, art and order from the final design.
-- Each booth keeps its id, QR token and manual code, so badges campers
-- already collected stay linked and printed QR codes keep working. The title,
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
    ('30000000-0000-4000-8000-000000000016'::uuid, 1, 'มองไม่เห็นแต่มีอยู่จริง', 'Nano', '/images/badges/booths/nano.webp'),
    ('30000000-0000-4000-8000-000000000001'::uuid, 2, 'ภาคอะไรน้ำลายเต็มพื้น', 'CP&CEDT', '/images/badges/booths/cp-cedt.webp'),
    ('30000000-0000-4000-8000-000000000004'::uuid, 3, 'ปูนไม่แห้งห้ามกลับ', 'CE', '/images/badges/booths/ce.webp'),
    ('30000000-0000-4000-8000-000000000018'::uuid, 4, 'สัญญาณดีแต่ไม่มีคนคุย', 'ICE', '/images/badges/booths/ice.webp'),
    ('30000000-0000-4000-8000-000000000006'::uuid, 5, 'Optimize ทุกอย่างยกเว้นเวลานอน', 'IE', '/images/badges/booths/ie.webp'),
    ('30000000-0000-4000-8000-000000000013'::uuid, 6, 'คนค้าชิปสาขาสามย่าน', 'Semi', '/images/badges/booths/semi.webp'),
    ('30000000-0000-4000-8000-000000000008'::uuid, 7, 'รู้ทุกพิกัดยกเว้นใจเธอ', 'SV', '/images/badges/booths/sv.webp'),
    ('30000000-0000-4000-8000-000000000010'::uuid, 8, 'สายมู(ดู)หิน', 'GE', '/images/badges/booths/ge.webp'),
    ('30000000-0000-4000-8000-000000000011'::uuid, 9, 'สุดต่านบ่อน้ำมัน', 'PE', '/images/badges/booths/pe.webp'),
    ('30000000-0000-4000-8000-000000000003'::uuid, 10, 'ซ่อมเครื่องได้แต่ซ่อมใจคงจะไม่ไหว', 'ME&AE', '/images/badges/booths/me-ae.webp'),
    ('30000000-0000-4000-8000-000000000009'::uuid, 11, 'ชาวร็อก(โลหะ)ชั้น 16', 'Metal', '/images/badges/booths/metal.webp'),
    ('30000000-0000-4000-8000-000000000017'::uuid, 12, 'ปั้น 3D จนตาแฉะ', 'ADME', '/images/badges/booths/adme.webp'),
    ('30000000-0000-4000-8000-000000000015'::uuid, 13, 'ชีวิตติดปีกแต่ตังค์ติดดิน', 'Aero', '/images/badges/booths/aero.webp'),
    ('30000000-0000-4000-8000-000000000012'::uuid, 14, 'เรืองแสงในที่มืด', 'NE', '/images/badges/booths/ne.webp'),
    ('30000000-0000-4000-8000-000000000005'::uuid, 15, 'เคมีตรงกันแค่ในบีกเกอร์', 'Che&ChPE', '/images/badges/booths/che-chpe.webp'),
    ('30000000-0000-4000-8000-000000000007'::uuid, 16, 'รักษ์โลกแล้วขอรักเธอบ้างสิ', 'Envi', '/images/badges/booths/envi.webp'),
    ('30000000-0000-4000-8000-000000000014'::uuid, 17, 'ผู้สร้าง Skynet ตึก 100', 'ROBOT', '/images/badges/booths/robot.webp'),
    ('30000000-0000-4000-8000-000000000002'::uuid, 18, 'ช็อตฟีล 300V', 'EE', '/images/badges/booths/ee.webp')
) AS v (id, number, name, abbreviation, badge_image)
WHERE b.id = v.id;

ALTER TABLE public.badge_booths
    ADD CONSTRAINT badge_booths_number_key UNIQUE (number);
