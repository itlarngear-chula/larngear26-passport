CREATE TABLE public.gear_accounts (
    house_id uuid PRIMARY KEY REFERENCES public.houses(id) ON DELETE RESTRICT,
    balance bigint NOT NULL DEFAULT 0 CHECK (balance >= 0),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.gear_transactions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    house_id uuid NOT NULL REFERENCES public.gear_accounts(house_id) ON DELETE RESTRICT,
    operation_id uuid NOT NULL UNIQUE,
    amount bigint NOT NULL CHECK (amount <> 0),
    balance_after bigint NOT NULL CHECK (balance_after >= 0),
    source text NOT NULL CHECK (source IN (
        'base_activity', 'wordle_daily', 'wordle_bonus', 'waste_sorting', 'badge', 'manual'
    )),
    source_ref text NOT NULL CHECK (source_ref ~ '[^[:space:]]'),
    admin_id uuid REFERENCES public.admins(id) ON DELETE RESTRICT,
    reason text CHECK (reason ~ '[^[:space:]]'),
    created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    CHECK (source NOT IN ('manual', 'base_activity') OR admin_id IS NOT NULL),
    CHECK (source <> 'manual' OR reason IS NOT NULL)
);

CREATE INDEX gear_transactions_house_history_idx
    ON public.gear_transactions (house_id, created_at DESC, id DESC);
CREATE INDEX gear_transactions_source_idx
    ON public.gear_transactions (house_id, source, source_ref);
CREATE INDEX gear_transactions_admin_idx
    ON public.gear_transactions (admin_id) WHERE admin_id IS NOT NULL;

CREATE TABLE public.gear_config (
    singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
    wordle_daily_cap integer NOT NULL DEFAULT 250 CHECK (wordle_daily_cap > 0),
    wordle_bonus_cap integer NOT NULL DEFAULT 500 CHECK (wordle_bonus_cap > 0),
    waste_sorting_cap integer NOT NULL DEFAULT 1000 CHECK (waste_sorting_cap > 0),
    badge_cap integer NOT NULL DEFAULT 500 CHECK (badge_cap > 0),
    mini_game_total_cap integer NOT NULL DEFAULT 3000 CHECK (mini_game_total_cap > 0),
    waste_sorting_reference_score integer NOT NULL DEFAULT 200 CHECK (waste_sorting_reference_score > 0),
    badge_booth_count integer NOT NULL DEFAULT 18 CHECK (badge_booth_count > 0),
    rounding_step integer NOT NULL DEFAULT 10 CHECK (rounding_step > 0)
);

INSERT INTO public.gear_config DEFAULT VALUES;

CREATE FUNCTION public.initialize_gear_account()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    INSERT INTO public.gear_accounts (house_id) VALUES (NEW.id);
    RETURN NEW;
END;
$$;

CREATE TRIGGER initialize_gear_account
    AFTER INSERT ON public.houses
    FOR EACH ROW EXECUTE FUNCTION public.initialize_gear_account();

INSERT INTO public.gear_accounts (house_id)
SELECT id FROM public.houses;

ALTER TABLE public.gear_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gear_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gear_config ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.gear_accounts, public.gear_transactions, public.gear_config
    FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.gear_accounts, public.gear_transactions, public.gear_config TO service_role;
REVOKE EXECUTE ON FUNCTION public.initialize_gear_account() FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION public.apply_gear_transaction(
    p_house_id uuid,
    p_operation_id uuid,
    p_amount bigint,
    p_source text,
    p_source_ref text,
    p_admin_id uuid DEFAULT NULL,
    p_reason text DEFAULT NULL
)
RETURNS public.gear_transactions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    current_balance bigint;
    next_balance bigint;
    entry public.gear_transactions;
BEGIN
    SELECT balance INTO current_balance
    FROM public.gear_accounts WHERE house_id = p_house_id
    FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Gear account not found' USING ERRCODE = 'P0002';
    END IF;

    IF EXISTS (SELECT 1 FROM public.gear_transactions WHERE operation_id = p_operation_id) THEN
        RAISE EXCEPTION 'Gear operation ID already used' USING ERRCODE = '23505';
    END IF;

    next_balance := current_balance + p_amount;
    IF next_balance < 0 THEN
        RAISE EXCEPTION 'Insufficient Gear balance' USING ERRCODE = '23514';
    END IF;

    -- The unique constraint also rejects concurrent reuse across different houses.
    INSERT INTO public.gear_transactions (
        house_id, operation_id, amount, balance_after, source, source_ref, admin_id, reason
    ) VALUES (
        p_house_id, p_operation_id, p_amount, next_balance, p_source, btrim(p_source_ref), p_admin_id, btrim(p_reason)
    ) RETURNING * INTO entry;

    UPDATE public.gear_accounts
    SET balance = next_balance, updated_at = entry.created_at
    WHERE house_id = p_house_id;
    RETURN entry;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.apply_gear_transaction(uuid, uuid, bigint, text, text, uuid, text)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.apply_gear_transaction(uuid, uuid, bigint, text, text, uuid, text)
    TO service_role;
