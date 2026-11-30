BEGIN;
DO $$
DECLARE a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); la uuid; lb uuid; la2 uuid; n int; i int;
BEGIN
  INSERT INTO auth.users (id) VALUES (a), (b);
  PERFORM set_config('request.jwt.claim.sub', a::text, true);
  SET LOCAL ROLE authenticated;

  -- legacy insert without list_id lands in an auto-created default list
  INSERT INTO public.watchlists (user_id, symbol, exchange) VALUES (a, 'SCOM', 'NSE');
  SELECT id INTO la FROM public.watchlist_lists WHERE user_id = a AND is_default;
  IF la IS NULL THEN RAISE EXCEPTION 'default list not created'; END IF;
  IF (SELECT list_id FROM public.watchlists WHERE user_id = a AND symbol = 'SCOM') <> la THEN
    RAISE EXCEPTION 'legacy row not filed in default list'; END IF;

  -- same symbol twice in one list is refused; allowed in another list
  BEGIN INSERT INTO public.watchlists (user_id, symbol, exchange) VALUES (a, 'SCOM', 'NSE');
    RAISE EXCEPTION 'duplicate accepted';
  EXCEPTION WHEN unique_violation THEN NULL; END;
  INSERT INTO public.watchlist_lists (user_id, name) VALUES (a, 'Banks') RETURNING id INTO la2;
  INSERT INTO public.watchlists (user_id, list_id, symbol, exchange) VALUES (a, la2, 'SCOM', 'NSE');

  -- list names unique per user, case-insensitive
  BEGIN INSERT INTO public.watchlist_lists (user_id, name) VALUES (a, ' banks ');
    RAISE EXCEPTION 'duplicate name accepted';
  EXCEPTION WHEN unique_violation THEN NULL; END;

  -- cannot flip default flag or reassign owner
  BEGIN UPDATE public.watchlist_lists SET is_default = true WHERE id = la2;
    RAISE EXCEPTION 'is_default update allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;

  -- default list cannot be deleted; others can
  DELETE FROM public.watchlist_lists WHERE id = la;
  IF NOT EXISTS (SELECT 1 FROM public.watchlist_lists WHERE id = la) THEN RAISE EXCEPTION 'default list deleted'; END IF;
  DELETE FROM public.watchlist_lists WHERE id = la2;
  IF (SELECT count(*) FROM public.watchlists WHERE list_id = la2) <> 0 THEN RAISE EXCEPTION 'items not cascaded'; END IF;

  -- list cap: default + 9 more allowed, 11th refused
  FOR i IN 1..9 LOOP INSERT INTO public.watchlist_lists (user_id, name) VALUES (a, 'L' || i); END LOOP;
  BEGIN INSERT INTO public.watchlist_lists (user_id, name) VALUES (a, 'too many');
    RAISE EXCEPTION 'list cap not enforced';
  EXCEPTION WHEN check_violation THEN NULL; END;

  -- item cap per list
  FOR i IN 1..99 LOOP INSERT INTO public.watchlists (user_id, list_id, symbol, exchange) VALUES (a, la, 'S' || i, 'NSE'); END LOOP;
  BEGIN INSERT INTO public.watchlists (user_id, list_id, symbol, exchange) VALUES (a, la, 'OVER', 'NSE');
    RAISE EXCEPTION 'item cap not enforced';
  EXCEPTION WHEN check_violation THEN NULL; END;

  -- user b cannot see or write into a's lists
  PERFORM set_config('request.jwt.claim.sub', b::text, true);
  IF (SELECT count(*) FROM public.watchlist_lists WHERE user_id = a) <> 0 THEN RAISE EXCEPTION 'b can read a lists'; END IF;
  IF (SELECT count(*) FROM public.watchlists WHERE user_id = a) <> 0 THEN RAISE EXCEPTION 'b can read a items'; END IF;
  BEGIN INSERT INTO public.watchlists (user_id, list_id, symbol, exchange) VALUES (b, la, 'HACK', 'NSE');
    RAISE EXCEPTION 'b wrote into a list';
  EXCEPTION WHEN insufficient_privilege OR check_violation THEN NULL; END;
  DELETE FROM public.watchlist_lists WHERE id = la;
  RESET ROLE;
  IF NOT EXISTS (SELECT 1 FROM public.watchlist_lists WHERE id = la) THEN RAISE EXCEPTION 'b deleted a list'; END IF;
END $$;
ROLLBACK;
