-- Development only. Run after the house seed against a local database.
WITH sample_stats (house_id, badges, points, messages) AS (
    VALUES
        ('00000000-0000-4000-8000-000000000001'::uuid, 56, 7890, 128),
        ('00000000-0000-4000-8000-000000000002', 48, 6420, 95),
        ('00000000-0000-4000-8000-000000000003', 51, 7150, 112),
        ('00000000-0000-4000-8000-000000000004', 44, 5980, 89),
        ('00000000-0000-4000-8000-000000000005', 59, 8120, 134),
        ('00000000-0000-4000-8000-000000000006', 53, 6890, 106),
        ('00000000-0000-4000-8000-000000000007', 60, 7540, 121),
        ('00000000-0000-4000-8000-000000000008', 62, 7890, 141)
)
INSERT INTO public.wrap_snapshots (house_id, version, slides)
SELECT houses.id, 1, jsonb_build_array(
    jsonb_build_object('id', 'cover', 'type', 'cover', 'title', 'LARNGEAR 26 WRAP'),
    jsonb_build_object('id', 'camp-intro', 'type', 'camp_intro', 'days', 4, 'houseName', houses.name),
    jsonb_build_object('id', 'badges', 'type', 'badges', 'count', sample_stats.badges),
    jsonb_build_object('id', 'game-score', 'type', 'game_score', 'points', sample_stats.points),
    jsonb_build_object('id', 'house-messages', 'type', 'house_messages', 'count', sample_stats.messages),
    jsonb_build_object(
        'id', 'staff-letter', 'type', 'staff_letter',
        'text', 'ขอบคุณน้อง ๆ ที่มาสร้างความทรงจำด้วยกัน',
        'signoff', 'จากพี่ ๆ บ้าน' || houses.name
    ),
    jsonb_build_object('id', 'closing', 'type', 'closing')
)
FROM sample_stats
JOIN public.houses ON houses.id = sample_stats.house_id
ON CONFLICT (house_id, version) DO NOTHING;
