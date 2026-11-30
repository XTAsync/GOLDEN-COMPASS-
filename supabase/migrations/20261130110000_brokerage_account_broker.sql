-- Broker selection: remember which broker each linked account belongs to.
-- Existing accounts were linked before brokers could be chosen and no orders exist for them,
-- so they are filed under the sandbox broker.
ALTER TABLE public.brokerage_accounts
  ADD COLUMN broker_id text NOT NULL DEFAULT 'mock'
  CHECK (broker_id ~ '^[a-z0-9_]{1,40}$');

-- The same account number can exist at two different brokers.
ALTER TABLE public.brokerage_accounts
  DROP CONSTRAINT brokerage_accounts_user_id_account_id_key;
ALTER TABLE public.brokerage_accounts
  ADD CONSTRAINT brokerage_accounts_user_broker_account_key UNIQUE (user_id, broker_id, account_id);
