BEGIN;

DO $$
DECLARE
    actor uuid := gen_random_uuid();
    house uuid := gen_random_uuid();
    draft uuid;
    generated uuid;
    draft_batch jsonb;
    updated public.wrap_snapshots;
    slides jsonb := '[
        {"id":"cover","type":"cover","title":"House Wrap"},
        {"id":"badges","type":"badges","count":2},
        {"id":"letter","type":"staff_letter","text":"Thanks","signoff":"Staff"}
    ]';
BEGIN
    INSERT INTO auth.users (id) VALUES (actor);
    INSERT INTO public.admins (id, auth_user_id, role) VALUES (actor, actor, 'super_admin');
    INSERT INTO public.houses (id, name) VALUES (house, 'Admin Wrap test ' || house);
    INSERT INTO public.wrap_snapshots (house_id, version, slides)
    VALUES (house, 1, slides) RETURNING id INTO draft;

    SET LOCAL ROLE service_role;
    BEGIN
        PERFORM public.mutate_wrap_snapshot(draft, actor, 'edit', slides - 0);
        RAISE EXCEPTION 'Deleted slide was accepted';
    EXCEPTION WHEN SQLSTATE 'PW400' THEN NULL;
    END;
    BEGIN
        PERFORM public.mutate_wrap_snapshot(draft, actor, 'edit',
            jsonb_build_array(slides->1, slides->0, slides->2));
        RAISE EXCEPTION 'Reordered slides were accepted';
    EXCEPTION WHEN SQLSTATE 'PW400' THEN NULL;
    END;
    BEGIN
        PERFORM public.mutate_wrap_snapshot(draft, actor, 'edit', jsonb_set(slides, '{0,title}', '"Edited"'));
        RAISE EXCEPTION 'Immutable title was accepted';
    EXCEPTION WHEN SQLSTATE 'PW400' THEN NULL;
    END;
    updated := public.mutate_wrap_snapshot(draft, actor, 'edit',
        jsonb_set(slides, '{1,overriddenFields}', '["count"]'));
    ASSERT updated.slides = slides;
    updated := public.mutate_wrap_snapshot(draft, actor, 'edit',
        jsonb_set(jsonb_set(slides, '{1,count}', '0'), '{1,overriddenFields}', '["title"]'));
    ASSERT updated.slides->1->'count' = '0'::jsonb;
    ASSERT updated.slides->1->'overriddenFields' = '["count"]'::jsonb;
    updated := public.mutate_wrap_snapshot(draft, actor, 'edit',
        jsonb_set(updated.slides, '{1,hidden}', 'true'));
    ASSERT updated.slides->1->'overriddenFields' = '["count","hidden"]'::jsonb;

    BEGIN
        PERFORM public.mutate_wrap_snapshot(draft, gen_random_uuid(), 'edit',
            jsonb_set(updated.slides, '{1,count}', '7'));
        RAISE EXCEPTION 'Edit committed without a valid audit actor';
    EXCEPTION WHEN foreign_key_violation THEN NULL;
    END;
    ASSERT (SELECT s.slides->1->'count' = '0'::jsonb FROM public.wrap_snapshots s WHERE id = draft);
    PERFORM public.mutate_wrap_snapshot(draft, actor, 'publish');
    draft_batch := jsonb_build_array(jsonb_build_object('house_id', house, 'slides', slides));
    SELECT id INTO STRICT generated FROM public.generate_admin_wrap_drafts(actor, draft_batch);
    ASSERT (SELECT status = 'published' FROM public.wrap_snapshots WHERE id = draft);
    BEGIN
        PERFORM public.generate_admin_wrap_drafts(gen_random_uuid(), draft_batch);
        RAISE EXCEPTION 'Draft generation committed without a valid audit actor';
    EXCEPTION WHEN foreign_key_violation THEN NULL;
    END;
    ASSERT (SELECT id = generated AND version = 2 FROM public.wrap_snapshots WHERE house_id = house AND status = 'draft');
    PERFORM public.mutate_wrap_snapshot(draft, actor, 'unpublish');
    PERFORM public.update_wrap_settings(actor, true, '2099-01-01T00:00:00Z');
    RESET ROLE;

    ASSERT (SELECT array_agg(action ORDER BY action) = ARRAY[
        'wrap.edit', 'wrap.edit', 'wrap.generate', 'wrap.publish', 'wrap.settings', 'wrap.unpublish'
    ] FROM public.admin_audit_log WHERE admin_id = actor);
    ASSERT (SELECT bool_and(meta = '{}'::jsonb) FROM public.admin_audit_log WHERE admin_id = actor);
END
$$;

ROLLBACK;
