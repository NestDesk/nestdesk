BEGIN;

CREATE TABLE IF NOT EXISTS public.mess_menus (
  hostel_id UUID PRIMARY KEY REFERENCES public.hostels(id) ON DELETE CASCADE,
  menu JSONB NOT NULL CHECK (jsonb_typeof(menu) = 'object'),
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Only the server routes may read or write menus, after checking property access.
ALTER TABLE public.mess_menus ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.mess_menus FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.mess_menus TO service_role;

DROP TRIGGER IF EXISTS trg_mess_menus_updated_at ON public.mess_menus;
CREATE TRIGGER trg_mess_menus_updated_at
  BEFORE UPDATE ON public.mess_menus
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.mess_stock (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hostel_id UUID NOT NULL REFERENCES public.hostels(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 100),
  unit TEXT NOT NULL CHECK (length(trim(unit)) BETWEEN 1 AND 20),
  quantity NUMERIC(12,3) NOT NULL CHECK (quantity BETWEEN 0 AND 999999999.999),
  reorder_at NUMERIC(12,3) NOT NULL CHECK (reorder_at BETWEEN 0 AND 999999999.999),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS mess_stock_property_item_idx
  ON public.mess_stock (hostel_id, lower(name));

ALTER TABLE public.mess_stock ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.mess_stock FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.mess_stock TO service_role;

DROP TRIGGER IF EXISTS trg_mess_stock_updated_at ON public.mess_stock;
CREATE TRIGGER trg_mess_stock_updated_at
  BEFORE UPDATE ON public.mess_stock
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- One actual kitchen count per property and day, distinct from tenant plans.
CREATE TABLE IF NOT EXISTS public.mess_service (
  hostel_id UUID NOT NULL REFERENCES public.hostels(id) ON DELETE CASCADE,
  service_date DATE NOT NULL,
  portions JSONB NOT NULL CHECK (jsonb_typeof(portions) = 'object'),
  PRIMARY KEY (hostel_id, service_date)
);

ALTER TABLE public.mess_service ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.mess_service FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.mess_service TO service_role;

CREATE TABLE IF NOT EXISTS public.mess_choices (
  hostel_id UUID NOT NULL REFERENCES public.hostels(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  meal_date DATE NOT NULL,
  meal TEXT NOT NULL CHECK (meal IN ('Breakfast', 'Lunch', 'Snacks', 'Dinner')),
  attending BOOLEAN NOT NULL,
  PRIMARY KEY (hostel_id, meal_date, tenant_id, meal)
);

CREATE INDEX IF NOT EXISTS mess_choices_tenant_date_idx
  ON public.mess_choices (tenant_id, meal_date);

-- A skipped meal has attending = false; clearing a choice removes the row.
ALTER TABLE public.mess_choices ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.mess_choices FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.mess_choices TO service_role;

-- Food/Mess and property expenses share the same financial ledger.
-- Preserve every current and legacy category, including older kitchen bills.
ALTER TABLE public.expenses
  DROP CONSTRAINT IF EXISTS expenses_category_check,
  ADD CONSTRAINT expenses_category_check CHECK (category IN (
    'amenities', 'carpenter', 'electrical_repairs', 'electricity', 'electricity_bills',
    'gas', 'government_fees', 'housekeeping_cleaning', 'insurance', 'internet',
    'kitchen_supplies', 'laundry_linen', 'legal_professional', 'maintenance_repair',
    'maintenance_repairs', 'marketing', 'mess_catering', 'mess_fuel', 'mess_groceries',
    'mess_staff', 'mess_supplies', 'miscellaneous', 'painting', 'pest_control', 'plumbing',
    'property_supplies', 'property_tax', 'repairs', 'security_services', 'software_saas',
    'software_services', 'staff_salary', 'transportation', 'waste_management', 'water'
  ));

COMMIT;
