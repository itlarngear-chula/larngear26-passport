-- Badge titles and art from the final design.
-- Each booth keeps its id, number, QR token and manual code, so badges
-- campers already collected stay linked. Only the title shown to campers,
-- the abbreviation and the image change.
UPDATE public.badge_booths AS b
SET
    name = v.name,
    abbreviation = v.abbreviation,
    badge_image = v.badge_image
FROM (VALUES
    ('30000000-0000-4000-8000-000000000001'::uuid, 'ภาคอะไรน้ำลายเต็มพื้น', 'CP&CEDT', '/images/badges/booths/cp-cedt.webp'),
    ('30000000-0000-4000-8000-000000000002'::uuid, 'ช็อตฟีล 300V', 'EE', '/images/badges/booths/ee.webp'),
    ('30000000-0000-4000-8000-000000000003'::uuid, 'ซ่อมเครื่องได้แต่ซ่อมใจคงจะไม่ไหว', 'ME&AE', '/images/badges/booths/me-ae.webp'),
    ('30000000-0000-4000-8000-000000000004'::uuid, 'ปูนไม่แห้งห้ามกลับ', 'CE', '/images/badges/booths/ce.webp'),
    ('30000000-0000-4000-8000-000000000005'::uuid, 'เคมีตรงกันแค่ในบีกเกอร์', 'Che&ChPE', '/images/badges/booths/che-chpe.webp'),
    ('30000000-0000-4000-8000-000000000006'::uuid, 'Optimize ทุกอย่างยกเว้นเวลานอน', 'IE', '/images/badges/booths/ie.webp'),
    ('30000000-0000-4000-8000-000000000007'::uuid, 'รักษ์โลกแล้วขอรักเธอบ้างสิ', 'Envi', '/images/badges/booths/envi.webp'),
    ('30000000-0000-4000-8000-000000000008'::uuid, 'รู้ทุกพิกัดยกเว้นใจเธอ', 'SV', '/images/badges/booths/sv.webp'),
    ('30000000-0000-4000-8000-000000000009'::uuid, 'ชาวร็อก(โลหะ)ชั้น 16', 'Metal', '/images/badges/booths/metal.webp'),
    ('30000000-0000-4000-8000-000000000010'::uuid, 'สายมู(ดู)หิน', 'GE', '/images/badges/booths/ge.webp'),
    ('30000000-0000-4000-8000-000000000011'::uuid, 'สุดต่านบ่อน้ำมัน', 'PE', '/images/badges/booths/pe.webp'),
    ('30000000-0000-4000-8000-000000000012'::uuid, 'เรืองแสงในที่มืด', 'NE', '/images/badges/booths/ne.webp'),
    ('30000000-0000-4000-8000-000000000013'::uuid, 'คนค้าชิปสาขาสามย่าน', 'Semi', '/images/badges/booths/semi.webp'),
    ('30000000-0000-4000-8000-000000000014'::uuid, 'ผู้สร้าง Skynet ตึก 100', 'ROBOT', '/images/badges/booths/robot.webp'),
    ('30000000-0000-4000-8000-000000000015'::uuid, 'ชีวิตติดปีกแต่ตังค์ติดดิน', 'Aero', '/images/badges/booths/aero.webp'),
    ('30000000-0000-4000-8000-000000000016'::uuid, 'มองไม่เห็นแต่มีอยู่จริง', 'Nano', '/images/badges/booths/nano.webp'),
    ('30000000-0000-4000-8000-000000000017'::uuid, 'ปั้น 3D จนตาแฉะ', 'ADME', '/images/badges/booths/adme.webp'),
    ('30000000-0000-4000-8000-000000000018'::uuid, 'สัญญาณดีแต่ไม่มีคนคุย', 'ICE', '/images/badges/booths/ice.webp')
) AS v (id, name, abbreviation, badge_image)
WHERE b.id = v.id;
