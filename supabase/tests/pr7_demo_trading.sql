BEGIN;
DO $$
DECLARE a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); i int;
BEGIN
  INSERT INTO auth.users (id) VALUES (a), (b);
  PERFORM set_config('request.jwt.claim.sub', a::text, true);
  SET LOCAL ROLE authenticated;

  INSERT INTO public.demo_positions (user_id, symbol, exchange, quantity, avg_cost, realized_pnl) VALUES (a, 'SCOM', 'NSE', 10, 15.5, 0);
  UPDATE public.demo_positions SET quantity = 5, realized_pnl = 12.5 WHERE user_id = a AND symbol = 'SCOM';
  INSERT INTO public.demo_orders (user_id, symbol, exchange, side, order_type, quantity, fill_price) VALUES (a, 'SCOM', 'NSE', 'buy', 'market', 10, 15.5);
  INSERT INTO public.demo_orders (user_id, symbol, exchange, side, order_type, quantity, limit_price, fill_price) VALUES (a, 'SCOM', 'NSE', 'sell', 'limit', 5, 16, 16.2);

  -- bad data is refused
  BEGIN INSERT INTO public.demo_orders (user_id, symbol, side, order_type, quantity, fill_price) VALUES (a, 'X', 'short', 'market', 1, 1);
    RAISE EXCEPTION 'bad side accepted'; EXCEPTION WHEN check_violation THEN NULL; END;
  BEGIN INSERT INTO public.demo_orders (user_id, symbol, side, order_type, quantity, fill_price) VALUES (a, 'X', 'buy', 'limit', 1, 1);
    RAISE EXCEPTION 'limit order without limit price accepted'; EXCEPTION WHEN check_violation THEN NULL; END;
  BEGIN INSERT INTO public.demo_orders (user_id, symbol, side, order_type, quantity, fill_price) VALUES (a, 'X', 'buy', 'market', 0, 1);
    RAISE EXCEPTION 'zero quantity accepted'; EXCEPTION WHEN check_violation THEN NULL; END;
  BEGIN INSERT INTO public.demo_orders (user_id, symbol, side, order_type, quantity, fill_price) VALUES (a, 'bad symbol!', 'buy', 'market', 1, 1);
    RAISE EXCEPTION 'bad symbol accepted'; EXCEPTION WHEN check_violation THEN NULL; END;
  BEGIN INSERT INTO public.demo_positions (user_id, symbol, quantity, avg_cost, realized_pnl) VALUES (a, 'NEG', -1, 1, 0);
    RAISE EXCEPTION 'negative quantity accepted'; EXCEPTION WHEN check_violation THEN NULL; END;

  -- orders cannot be edited after the fact
  BEGIN UPDATE public.demo_orders SET fill_price = 1 WHERE user_id = a;
    RAISE EXCEPTION 'order update allowed'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;

  -- history cap: 2 stored + 498 more = 500, the next is refused
  FOR i IN 1..498 LOOP
    INSERT INTO public.demo_orders (user_id, symbol, side, order_type, quantity, fill_price) VALUES (a, 'CAP', 'buy', 'market', 1, 1);
  END LOOP;
  BEGIN INSERT INTO public.demo_orders (user_id, symbol, side, order_type, quantity, fill_price) VALUES (a, 'CAP', 'buy', 'market', 1, 1);
    RAISE EXCEPTION 'history cap not enforced'; EXCEPTION WHEN check_violation THEN NULL; END;

  -- user b cannot read, change or write as user a
  PERFORM set_config('request.jwt.claim.sub', b::text, true);
  IF (SELECT count(*) FROM public.demo_orders WHERE user_id = a) <> 0 THEN RAISE EXCEPTION 'b reads a orders'; END IF;
  IF (SELECT count(*) FROM public.demo_positions WHERE user_id = a) <> 0 THEN RAISE EXCEPTION 'b reads a positions'; END IF;
  UPDATE public.demo_positions SET quantity = 999 WHERE user_id = a;
  DELETE FROM public.demo_orders WHERE user_id = a;
  BEGIN INSERT INTO public.demo_orders (user_id, symbol, side, order_type, quantity, fill_price) VALUES (a, 'X', 'buy', 'market', 1, 1);
    RAISE EXCEPTION 'b inserted as a'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN INSERT INTO public.demo_positions (user_id, symbol, quantity, avg_cost, realized_pnl) VALUES (a, 'ZZ', 1, 1, 0);
    RAISE EXCEPTION 'b inserted position as a'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  RESET ROLE;
  IF (SELECT quantity FROM public.demo_positions WHERE user_id = a AND symbol = 'SCOM') <> 5 THEN RAISE EXCEPTION 'b changed a position'; END IF;
  IF (SELECT count(*) FROM public.demo_orders WHERE user_id = a) <> 500 THEN RAISE EXCEPTION 'b deleted a orders'; END IF;
END $$;
ROLLBACK;
