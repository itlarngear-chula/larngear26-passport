-- Messages schema: house messages, announcements, and broadcasts
CREATE TABLE public.messages (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    house_id uuid REFERENCES public.houses(id) ON DELETE RESTRICT,
    kind text NOT NULL CHECK (kind IN ('message', 'announcement')),
    author_camper_id uuid REFERENCES public.campers(id) ON DELETE RESTRICT,
    author_admin_id uuid REFERENCES public.admins(id) ON DELETE RESTRICT,
    content text NOT NULL CHECK (btrim(content, E' \t\n\r') <> ''),
    created_at timestamptz NOT NULL DEFAULT now(),
    edited_at timestamptz,
    deleted_at timestamptz,
    deleted_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,

    -- Exactly one author must be set (either camper or admin, never both or neither)
    CONSTRAINT chk_messages_single_author
        CHECK (num_nonnulls(author_camper_id, author_admin_id) = 1),

    -- Camper messages must belong to a specific house (no broadcasts) and be authored by a camper;
    -- announcements must be authored by an admin (house_id NULL = broadcast to all houses)
    CONSTRAINT chk_messages_kind_and_author
        CHECK (
            (kind = 'message' AND house_id IS NOT NULL AND author_camper_id IS NOT NULL)
            OR (kind = 'announcement' AND author_admin_id IS NOT NULL)
        ),

    -- Prevent setting deleted_by on a non-deleted row (still allows ON DELETE SET NULL on deleted_by)
    CONSTRAINT chk_messages_deleted_by_requires_deleted_at
        CHECK (deleted_by IS NULL OR deleted_at IS NOT NULL)
);

-- Main read path: non-deleted messages for a specific house, newest first
CREATE INDEX idx_messages_house_created_at
    ON public.messages (house_id, created_at DESC, id)
    WHERE deleted_at IS NULL AND house_id IS NOT NULL;

-- Broadcast read path: non-deleted announcements sent to all houses, newest first
CREATE INDEX idx_messages_broadcast_created_at
    ON public.messages (created_at DESC, id)
    WHERE deleted_at IS NULL AND house_id IS NULL;

-- Camper author lookup: supports per-camper rate limiting (BE-02) and Wrap stats ([04])
CREATE INDEX idx_messages_author_camper_id
    ON public.messages (author_camper_id, created_at DESC)
    WHERE author_camper_id IS NOT NULL;

-- Enable RLS (deny-by-default) until IT-03-BE-04 adds policies
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;