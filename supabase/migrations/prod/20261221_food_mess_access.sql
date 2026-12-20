BEGIN;

-- Subscription activation, expiry and rollback use the server's service role.
-- Keep the existing owner-scoped SELECT policy for subscription history.
DROP POLICY IF EXISTS subscriptions_insert_own ON public.subscriptions;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.subscriptions FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.subscriptions TO service_role;

-- Combine with the existing owner policies, without widening access to any row.
-- FOR ALL also uses this predicate as WITH CHECK, so a client cannot insert
-- food bills or recategorize property bills to bypass the paid API.
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
REVOKE TRUNCATE ON public.expenses FROM PUBLIC, anon, authenticated;
DROP POLICY IF EXISTS expenses_mess_server_only ON public.expenses;
CREATE POLICY expenses_mess_server_only ON public.expenses
  AS RESTRICTIVE FOR ALL TO anon, authenticated
  USING (category NOT IN (
    'mess_groceries', 'mess_fuel', 'mess_staff', 'mess_catering', 'mess_supplies', 'kitchen_supplies'
  ));

COMMIT;
