-- Public-read, service-role-write Supabase Storage bucket for camper avatars.
-- Campers authenticate with the opaque `lg_passport_session` cookie rather than
-- a Supabase Auth JWT, so uploads go through `POST /api/camper/avatar` using
-- `service_role` (no direct client INSERT/UPDATE/DELETE policies).

INSERT INTO storage.buckets (
    id,
    name,
    public,
    file_size_limit,
    allowed_mime_types
)
VALUES (
    'avatars',
    'avatars',
    true,
    2097152,
    ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET
    public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_policies
        WHERE schemaname = 'storage'
          AND tablename = 'objects'
          AND policyname = 'avatars_public_read'
    ) THEN
        CREATE POLICY avatars_public_read
            ON storage.objects
            FOR SELECT
            TO anon, authenticated
            USING (bucket_id = 'avatars');
    END IF;
END
$$;
