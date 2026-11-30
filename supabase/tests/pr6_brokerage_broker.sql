BEGIN;
DO $$
DECLARE a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); n int;
BEGIN
  INSERT INTO auth.users (id) VALUES (a), (b);
  PERFORM set_config('request.jwt.claim.sub', a::text, true);
  SET LOCAL ROLE authenticated;

  -- legacy insert without broker_id is filed under the sandbox
  INSERT INTO public.brokerage_accounts (user_id, account_id) VALUES (a, 'acc_1');
  IF (SELECT broker_id FROM public.brokerage_accounts WHERE user_id = a AND account_id = 'acc_1') <> 'mock' THEN
    RAISE EXCEPTION 'default broker is not mock'; END IF;

  -- same account id at a different broker is allowed; same broker twice is refused
  INSERT INTO public.brokerage_accounts (user_id, account_id, broker_id) VALUES (a, 'acc_1', 'mystocks');
  BEGIN INSERT INTO public.brokerage_accounts (user_id, account_id, broker_id) VALUES (a, 'acc_1', 'mystocks');
    RAISE EXCEPTION 'duplicate accepted';
  EXCEPTION WHEN unique_violation THEN NULL; END;

  -- malformed broker ids are refused
  BEGIN INSERT INTO public.brokerage_accounts (user_id, account_id, broker_id) VALUES (a, 'acc_2', 'Bad Broker!');
    RAISE EXCEPTION 'bad broker id accepted';
  EXCEPTION WHEN check_violation THEN NULL; END;
  BEGIN INSERT INTO public.brokerage_accounts (user_id, account_id, broker_id) VALUES (a, 'acc_3', '');
    RAISE EXCEPTION 'empty broker id accepted';
  EXCEPTION WHEN check_violation THEN NULL; END;

  -- another user cannot see or write as this user
  PERFORM set_config('request.jwt.claim.sub', b::text, true);
  IF (SELECT count(*) FROM public.brokerage_accounts WHERE user_id = a) <> 0 THEN RAISE EXCEPTION 'b can read a accounts'; END IF;
  BEGIN INSERT INTO public.brokerage_accounts (user_id, account_id, broker_id) VALUES (a, 'acc_x', 'mock');
    RAISE EXCEPTION 'b inserted as a';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  RESET ROLE;
END $$;
ROLLBACK;
