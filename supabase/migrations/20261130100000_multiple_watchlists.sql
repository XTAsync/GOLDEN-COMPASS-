-- T30: named watchlists per user. Existing rows move into one default list per user.
-- Old clients that insert into public.watchlists without list_id keep working: a trigger
-- files the row into the user's default list (creating it on first use).

CREATE TABLE public.watchlist_lists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 40),
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX watchlist_lists_user_name_idx ON public.watchlist_lists (user_id, lower(btrim(name)));
CREATE UNIQUE INDEX watchlist_lists_one_default_idx ON public.watchlist_lists (user_id) WHERE is_default;

ALTER TABLE public.watchlist_lists ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.watchlist_lists FROM anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.watchlist_lists TO authenticated;
GRANT UPDATE (name) ON public.watchlist_lists TO authenticated;
GRANT ALL ON public.watchlist_lists TO service_role;

CREATE POLICY "Users read own lists" ON public.watchlist_lists FOR SELECT TO authenticated
  USING (user_id = auth.uid());
CREATE POLICY "Users create own lists" ON public.watchlist_lists FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());
CREATE POLICY "Users rename own lists" ON public.watchlist_lists FOR UPDATE TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
-- The default list cannot be deleted by the user (account deletion still cascades).
CREATE POLICY "Users delete own non-default lists" ON public.watchlist_lists FOR DELETE TO authenticated
  USING (user_id = auth.uid() AND NOT is_default);

CREATE FUNCTION public.watchlist_lists_limit() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF (SELECT count(*) FROM public.watchlist_lists WHERE user_id = NEW.user_id) >= 10 THEN
    RAISE EXCEPTION 'watchlist limit reached (10 lists)' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER watchlist_lists_limit_trg BEFORE INSERT ON public.watchlist_lists
  FOR EACH ROW EXECUTE FUNCTION public.watchlist_lists_limit();

-- Backfill: one default list per user that already has items.
ALTER TABLE public.watchlists ADD COLUMN list_id uuid REFERENCES public.watchlist_lists(id) ON DELETE CASCADE;
INSERT INTO public.watchlist_lists (user_id, name, is_default)
  SELECT DISTINCT user_id, 'Watchlist', true FROM public.watchlists;
UPDATE public.watchlists w SET list_id = l.id
  FROM public.watchlist_lists l WHERE l.user_id = w.user_id AND l.is_default;
ALTER TABLE public.watchlists ALTER COLUMN list_id SET NOT NULL;

DROP INDEX public.watchlists_user_symbol_idx;
CREATE UNIQUE INDEX watchlists_list_symbol_idx ON public.watchlists (list_id, symbol, exchange);
CREATE INDEX watchlists_user_idx ON public.watchlists (user_id);

CREATE FUNCTION public.watchlists_before_insert() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.list_id IS NULL THEN
    SELECT id INTO NEW.list_id FROM public.watchlist_lists
      WHERE user_id = NEW.user_id AND is_default;
    IF NEW.list_id IS NULL THEN
      INSERT INTO public.watchlist_lists (user_id, name, is_default)
        VALUES (NEW.user_id, 'Watchlist', true)
        ON CONFLICT DO NOTHING;
      SELECT id INTO NEW.list_id FROM public.watchlist_lists
        WHERE user_id = NEW.user_id AND is_default;
    END IF;
  END IF;
  -- A row may only point at a list the same user owns. Checked here rather than in the RLS policy
  -- because a policy subquery cannot see a default list created by this same statement.
  IF NOT EXISTS (SELECT 1 FROM public.watchlist_lists WHERE id = NEW.list_id AND user_id = NEW.user_id) THEN
    RAISE EXCEPTION 'list does not belong to user' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF TG_OP = 'INSERT'
     AND (SELECT count(*) FROM public.watchlists WHERE list_id = NEW.list_id) >= 100 THEN
    RAISE EXCEPTION 'watchlist is full (100 symbols)' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER watchlists_before_write_trg BEFORE INSERT OR UPDATE OF list_id, user_id ON public.watchlists
  FOR EACH ROW EXECUTE FUNCTION public.watchlists_before_insert();

-- Policy unchanged (user_id = auth.uid()); list ownership is enforced by the trigger above.
