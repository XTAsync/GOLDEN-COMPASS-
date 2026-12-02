-- T31: save practice (demo) orders and positions per user. No real money or broker is involved;
-- the browser computes fills with the demo engine and each user can only touch their own rows.
-- Only filled orders are stored: the engine does not match pending limit orders later.

CREATE TABLE public.demo_positions (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  symbol text NOT NULL CHECK (symbol ~ '^[A-Za-z0-9.\-]{1,20}$'),
  exchange text NOT NULL DEFAULT 'GLOBAL' CHECK (exchange ~ '^[A-Za-z0-9_]{1,20}$'),
  quantity integer NOT NULL CHECK (quantity >= 0 AND quantity <= 100000000),
  avg_cost numeric(18,4) NOT NULL CHECK (avg_cost >= 0 AND avg_cost < 1000000000),
  realized_pnl numeric(18,2) NOT NULL CHECK (abs(realized_pnl) < 1000000000000),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, symbol, exchange)
);

CREATE TABLE public.demo_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  symbol text NOT NULL CHECK (symbol ~ '^[A-Za-z0-9.\-]{1,20}$'),
  exchange text NOT NULL DEFAULT 'GLOBAL' CHECK (exchange ~ '^[A-Za-z0-9_]{1,20}$'),
  side text NOT NULL CHECK (side IN ('buy', 'sell')),
  order_type text NOT NULL CHECK (order_type IN ('market', 'limit')),
  quantity integer NOT NULL CHECK (quantity > 0 AND quantity <= 100000000),
  limit_price numeric(18,4) CHECK (limit_price > 0),
  fill_price numeric(18,4) NOT NULL CHECK (fill_price > 0 AND fill_price < 1000000000),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (order_type = 'market' OR limit_price IS NOT NULL)
);
CREATE INDEX demo_orders_user_created_idx ON public.demo_orders (user_id, created_at DESC);

ALTER TABLE public.demo_positions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.demo_orders ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.demo_positions, public.demo_orders FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.demo_positions TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.demo_orders TO authenticated;
GRANT ALL ON public.demo_positions, public.demo_orders TO service_role;

CREATE POLICY "Users manage own demo positions" ON public.demo_positions FOR ALL TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "Users read own demo orders" ON public.demo_orders FOR SELECT TO authenticated
  USING (user_id = auth.uid());
CREATE POLICY "Users add own demo orders" ON public.demo_orders FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());
CREATE POLICY "Users delete own demo orders" ON public.demo_orders FOR DELETE TO authenticated
  USING (user_id = auth.uid());

-- Keep history bounded: at most 500 stored practice orders per user.
CREATE FUNCTION public.demo_orders_limit() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF (SELECT count(*) FROM public.demo_orders WHERE user_id = NEW.user_id) >= 500 THEN
    RAISE EXCEPTION 'practice order history is full (500 orders)' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER demo_orders_limit_trg BEFORE INSERT ON public.demo_orders
  FOR EACH ROW EXECUTE FUNCTION public.demo_orders_limit();
