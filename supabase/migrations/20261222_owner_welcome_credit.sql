BEGIN;

-- Apply once on top of NestDesk's existing billing schema (including credit_transactions
-- and custom plan snapshots). No backfill or changes to existing balances.
CREATE TABLE IF NOT EXISTS public.owner_welcome_credits (
  phone_key bytea PRIMARY KEY,
  owner_id uuid UNIQUE REFERENCES public.owners ON DELETE SET NULL,
  granted_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT now() + interval '720 hours',
  amount_paise integer NOT NULL DEFAULT 29900,
  used_at timestamptz, used_paise integer NOT NULL DEFAULT 0,
  subscription_id uuid
);
ALTER TABLE public.owner_welcome_credits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.owner_welcome_credits, public.credit_transactions FROM PUBLIC, anon, authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.owners, public.payment_orders, public.subscriptions FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.owner_welcome_credits, public.credit_transactions,
  public.payment_orders, public.subscriptions, public.owners TO service_role;

CREATE OR REPLACE FUNCTION public.grant_owner_welcome_credit() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF current_user = 'service_role' AND NEW.phone_verified AND NEW.onboarding_completed
     AND (TG_OP = 'INSERT' OR NOT OLD.onboarding_completed) AND NEW.phone ~ '^([+]91)?[0-9]{10}$' THEN
    INSERT INTO public.owner_welcome_credits(owner_id, phone_key)
    VALUES (NEW.id, sha256(convert_to(right(NEW.phone, 10), 'UTF8'))) ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS grant_owner_welcome_credit ON public.owners;
CREATE TRIGGER grant_owner_welcome_credit AFTER INSERT OR UPDATE OF onboarding_completed ON public.owners
  FOR EACH ROW EXECUTE FUNCTION public.grant_owner_welcome_credit();

-- Commit the server's checkout quote once, even when a webhook races confirmation.
CREATE OR REPLACE FUNCTION public.settle_subscription_order(
  p_owner_id uuid, p_order_id uuid, p_payment_id text, p_signature text, p_payment_created_at timestamptz
) RETURNS jsonb LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  o public.payment_orders%ROWTYPE; current_term public.subscriptions%ROWTYPE;
  n jsonb; balance integer; promo integer; applied integer; remaining integer;
  start_at timestamptz; end_at timestamptz; sub_id uuid := gen_random_uuid();
BEGIN
  SELECT unused_credit_paise INTO STRICT balance FROM public.owners WHERE id = p_owner_id FOR UPDATE;
  SELECT * INTO STRICT o FROM public.payment_orders WHERE id = p_order_id AND owner_id = p_owner_id FOR UPDATE;
  IF o.status = 'paid' AND o.razorpay_payment_id IS NOT DISTINCT FROM p_payment_id THEN
    RETURN '{"success":true,"alreadyProcessed":true}';
  END IF;
  n := coalesce(o.notes, '{}');
  SELECT * INTO current_term FROM public.subscriptions
    WHERE owner_id = p_owner_id AND status IN ('active','grace_period') ORDER BY starts_at DESC LIMIT 1;
  start_at := clock_timestamp();
  promo := coalesce((n->>'welcome_credit_paise')::int, 0);
  applied := coalesce((n->>'total_credit_applied_paise')::int, (n->>'credit_used_paise')::int, 0);
  remaining := balance + coalesce((n->>'proration_credit_paise')::int, 0) - (applied - promo);
  IF o.status <> 'created' OR o.razorpay_payment_id IS NOT NULL OR remaining < 0 OR o.plan = 'free'
     OR (o.amount_paise = 0) <> (p_payment_id IS NULL)
     OR (n ? 'previous_subscription_id' AND (n->>'previous_subscription_id')::uuid IS DISTINCT FROM current_term.id)
     OR current_term.created_at > o.created_at
     OR ((n->>'proration_credit_paise')::int > 0 AND coalesce(p_payment_created_at, start_at) >= current_term.ends_at)
     OR o.amount_paise + applied <> (n->>'plan_price_paise')::int
  THEN RETURN '{"success":false}'; END IF;
  IF promo > 0 THEN
    UPDATE public.owner_welcome_credits SET used_at = start_at, used_paise = promo, subscription_id = sub_id
      WHERE owner_id = p_owner_id AND used_at IS NULL AND amount_paise = promo AND promo <= applied
        AND o.plan IN ('starter','micro','pro') AND n->>'billing_cycle' = 'monthly'
        AND o.created_at < expires_at AND coalesce(p_payment_created_at, start_at) < expires_at;
    IF NOT FOUND THEN RETURN '{"success":false}'; END IF;
  END IF;

  end_at := ((start_at AT TIME ZONE 'Asia/Kolkata') + CASE WHEN n->>'billing_cycle' = 'yearly'
    THEN interval '1 year' ELSE interval '1 month' END) AT TIME ZONE 'Asia/Kolkata';
  UPDATE public.payment_orders SET status = 'paid', razorpay_payment_id = p_payment_id, razorpay_signature = p_signature,
    updated_at = start_at, notes = n || jsonb_build_object('unused_credit_paise_after', remaining) WHERE id = o.id;
  UPDATE public.subscriptions SET status = 'expired', ends_at = least(ends_at, start_at)
    WHERE owner_id = p_owner_id AND status IN ('active','grace_period');
  INSERT INTO public.subscriptions (id, owner_id, plan, custom_plan_id, razorpay_sub_id, starts_at, ends_at)
    VALUES (sub_id, p_owner_id, o.plan, o.custom_plan_id, p_payment_id, start_at, end_at);
  UPDATE public.owners SET plan = o.plan, unused_credit_paise = remaining,
    active_plan_id = coalesce((n->>'purchased_plan_id')::uuid, o.custom_plan_id),
    active_plan_name = coalesce(n->>'purchased_plan_name', initcap(o.plan)) WHERE id = p_owner_id;
  IF applied > 0 THEN
    INSERT INTO public.credit_transactions (owner_id, payment_order_id, event_type, amount_paise, balance_before, balance_after, note, metadata)
      VALUES (p_owner_id, o.id, 'credit_used', applied, remaining + applied, remaining, n->>'billing_cycle',
              jsonb_build_object('welcome_credit_paise', promo, 'razorpay_order_id', o.razorpay_order_id));
  END IF;
  RETURN jsonb_build_object('success', true, 'starts_at', start_at, 'ends_at', end_at);
END $$;
REVOKE ALL ON FUNCTION public.settle_subscription_order FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.settle_subscription_order TO service_role;

COMMIT;
