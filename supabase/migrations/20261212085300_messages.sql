-- Messages schema: house messages, announcements, and broadcasts
CREATE TABLE public.messages (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    house_id uuid REFERENCES public.houses(id) ON DELETE RESTRICT,
    kind text NOT NULL CHECK (kind IN ('message', 'announcement')),
    author_camper_id uuid REFERENCES public.campers(id) ON DELETE RESTRICT,
    author_admin_id uuid REFERENCES public.admins(id) ON DELETE RESTRICT,
    content text NOT NULL CHECK (btrim(content, E' \t\n\r') <> '' AND char_length(content) <= 2000),
    created_at timestamptz NOT NULL DEFAULT now(),
    edited_at timestamptz,
    deleted_at timestamptz,
    deleted_by_camper_id uuid REFERENCES public.campers(id) ON DELETE RESTRICT,
    deleted_by_admin_id uuid REFERENCES public.admins(id) ON DELETE RESTRICT,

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

    -- At most one soft-delete actor (camper or admin) may be recorded
    CONSTRAINT chk_messages_deleted_by_single
        CHECK (num_nonnulls(deleted_by_camper_id, deleted_by_admin_id) <= 1),

    -- Prevent setting a soft-delete actor on a non-deleted row
    CONSTRAINT chk_messages_deleted_by_requires_deleted_at
        CHECK (
            (deleted_by_camper_id IS NULL AND deleted_by_admin_id IS NULL)
            OR deleted_at IS NOT NULL
        )
);

-- Main read path: non-deleted messages for a specific house, newest first
CREATE INDEX idx_messages_house_created_at
    ON public.messages (house_id, created_at DESC, id DESC)
    WHERE deleted_at IS NULL AND house_id IS NOT NULL;

-- Broadcast read path: non-deleted announcements sent to all houses, newest first
CREATE INDEX idx_messages_broadcast_created_at
    ON public.messages (created_at DESC, id DESC)
    WHERE deleted_at IS NULL AND house_id IS NULL;

-- Camper author lookup: supports per-camper rate limiting (BE-02) and Wrap stats ([04])
CREATE INDEX idx_messages_author_camper_id
    ON public.messages (author_camper_id, created_at DESC)
    WHERE author_camper_id IS NOT NULL;

-- Supporting FK indexes for admin author and soft-delete actors
CREATE INDEX idx_messages_author_admin_id
    ON public.messages (author_admin_id)
    WHERE author_admin_id IS NOT NULL;

CREATE INDEX idx_messages_deleted_by_camper_id
    ON public.messages (deleted_by_camper_id)
    WHERE deleted_by_camper_id IS NOT NULL;

CREATE INDEX idx_messages_deleted_by_admin_id
    ON public.messages (deleted_by_admin_id)
    WHERE deleted_by_admin_id IS NOT NULL;

-- Service-role only by default; revoke client Data API grants and keep RLS enabled
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.messages FROM anon, authenticated;
