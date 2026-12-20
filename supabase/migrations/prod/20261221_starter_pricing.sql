UPDATE public.subscription_plans
SET monthly_price_paise = 29900,
    yearly_price_paise = 322920,
    updated_at = NOW()
WHERE code = 'starter'
  AND is_active = TRUE
  AND (monthly_price_paise, yearly_price_paise) IS DISTINCT FROM (29900, 322920);
