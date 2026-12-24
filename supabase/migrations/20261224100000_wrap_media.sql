-- Photos and a video that admins upload for each house's Wrap.
--
-- Files live in the public-read `wrap-media` bucket under houses/<house id>/.
-- Admins upload through the Passport API with service_role: photos are
-- checked on the server, videos go straight to Storage through a signed
-- upload URL the API creates. There are no client write policies.

INSERT INTO storage.buckets (
    id,
    name,
    public,
    file_size_limit,
    allowed_mime_types
)
VALUES (
    'wrap-media',
    'wrap-media',
    true,
    26214400, -- 25 MB: the Staff video cap; photos are resized well below it
    -- MP4/MOV only: WebM does not play on older iPhones.
    ARRAY['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/quicktime']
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
          AND policyname = 'wrap_media_public_read'
    ) THEN
        CREATE POLICY wrap_media_public_read
            ON storage.objects
            FOR SELECT
            TO anon, authenticated
            USING (bucket_id = 'wrap-media');
    END IF;
END
$$;

-- Draft edits may now also set the memory photos and the Staff video.
-- Unchanged otherwise from 20261221121000_admin_wrap_mutations.sql; CREATE OR
-- REPLACE keeps the existing grants (service_role only).
CREATE OR REPLACE FUNCTION public.mutate_wrap_snapshot(
    p_snapshot_id uuid,
    p_admin_id uuid,
    p_action text,
    p_slides jsonb DEFAULT NULL
)
RETURNS public.wrap_snapshots
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    snapshot public.wrap_snapshots;
    stored_slide jsonb;
    submitted_slide jsonb;
    rebuilt_slides jsonb := '[]'::jsonb;
    changed_fields text[];
    editable_fields text[];
    existing_overrides jsonb;
    slide_position integer;
BEGIN
    SELECT * INTO STRICT snapshot
    FROM public.wrap_snapshots WHERE id = p_snapshot_id;

    -- Serialize publication changes per house, including the first publish.
    PERFORM 1 FROM public.houses WHERE id = snapshot.house_id FOR UPDATE;
    SELECT * INTO STRICT snapshot
    FROM public.wrap_snapshots WHERE id = p_snapshot_id FOR UPDATE;

    CASE p_action
        WHEN 'edit' THEN
            IF snapshot.status <> 'draft' THEN
                RAISE EXCEPTION 'Only drafts can be edited' USING ERRCODE = 'PW409';
            END IF;
            IF jsonb_typeof(p_slides) IS DISTINCT FROM 'array'
               OR jsonb_array_length(p_slides) <> jsonb_array_length(snapshot.slides) THEN
                RAISE EXCEPTION 'Keep the original slide list and order' USING ERRCODE = 'PW400';
            END IF;

            FOR slide_position IN 0..jsonb_array_length(snapshot.slides) - 1 LOOP
                stored_slide := snapshot.slides->slide_position;
                submitted_slide := p_slides->slide_position;
                editable_fields := ARRAY['hidden'] || CASE stored_slide->>'type'
                    WHEN 'camp_intro' THEN ARRAY['days']
                    WHEN 'badges' THEN ARRAY['count']
                    WHEN 'game_score' THEN ARRAY['points']
                    WHEN 'house_messages' THEN ARRAY['count']
                    WHEN 'staff_letter' THEN ARRAY['text', 'signoff', 'videoUrl', 'posterUrl']
                    WHEN 'memories' THEN ARRAY['photos']
                    ELSE ARRAY[]::text[]
                END;

                IF (stored_slide - editable_fields - 'overriddenFields')
                    IS DISTINCT FROM (submitted_slide - editable_fields - 'overriddenFields') THEN
                    RAISE EXCEPTION 'Only numbers, Staff letter text and video, memory photos and visibility can be edited'
                        USING ERRCODE = 'PW400';
                END IF;

                -- Default visibility is false. Treat an omitted flag and false alike.
                SELECT array_agg(field ORDER BY field) INTO changed_fields
                FROM unnest(editable_fields) field
                WHERE CASE WHEN field = 'hidden'
                    THEN coalesce(stored_slide->field, 'false'::jsonb)
                        IS DISTINCT FROM coalesce(submitted_slide->field, 'false'::jsonb)
                    ELSE stored_slide->field IS DISTINCT FROM submitted_slide->field
                END;

                IF changed_fields IS NOT NULL THEN
                    SELECT jsonb_agg(field ORDER BY field) INTO existing_overrides
                    FROM (
                        SELECT jsonb_array_elements_text(
                            coalesce(stored_slide->'overriddenFields', '[]'::jsonb)
                        ) AS field
                        UNION SELECT unnest(changed_fields)
                    ) overrides;
                    stored_slide := jsonb_set(stored_slide, '{overriddenFields}', existing_overrides);
                    FOR field_index IN 1..cardinality(changed_fields) LOOP
                        stored_slide := jsonb_set(
                            stored_slide,
                            ARRAY[changed_fields[field_index]],
                            coalesce(submitted_slide->changed_fields[field_index], 'false'::jsonb)
                        );
                    END LOOP;
                END IF;
                rebuilt_slides := rebuilt_slides || jsonb_build_array(stored_slide);
            END LOOP;

            IF rebuilt_slides = snapshot.slides THEN
                RETURN snapshot;
            END IF;
            UPDATE public.wrap_snapshots SET slides = rebuilt_slides
            WHERE id = snapshot.id RETURNING * INTO snapshot;
        WHEN 'publish' THEN
            IF snapshot.status = 'published' THEN
                RETURN snapshot;
            END IF;
            IF snapshot.status <> 'draft' THEN
                RAISE EXCEPTION 'Only drafts can be published' USING ERRCODE = 'PW409';
            END IF;
            UPDATE public.wrap_snapshots SET status = 'archived'
            WHERE house_id = snapshot.house_id AND status = 'published';

            UPDATE public.wrap_snapshots
            SET status = 'published', published_at = clock_timestamp(), published_by = p_admin_id
            WHERE id = snapshot.id RETURNING * INTO snapshot;
        WHEN 'unpublish' THEN
            IF snapshot.status = 'archived' AND snapshot.published_at IS NOT NULL THEN
                RETURN snapshot;
            END IF;
            IF snapshot.status <> 'published' THEN
                RAISE EXCEPTION 'Only published snapshots can be unpublished' USING ERRCODE = 'PW409';
            END IF;
            UPDATE public.wrap_snapshots SET status = 'archived'
            WHERE id = snapshot.id RETURNING * INTO snapshot;
        ELSE
            RAISE EXCEPTION 'Unknown Wrap action' USING ERRCODE = '22023';
    END CASE;

    INSERT INTO public.admin_audit_log (admin_id, action, entity_type, entity_id)
    VALUES (p_admin_id, 'wrap.' || p_action, 'wrap_snapshot', snapshot.id);
    RETURN snapshot;
END
$$;
