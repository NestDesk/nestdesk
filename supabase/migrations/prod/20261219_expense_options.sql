begin;

-- Allow the daily schedule supported by the expense form and recurrence worker.
alter table public.expenses
  drop constraint if exists expenses_recurring_frequency_check,
  add constraint expenses_recurring_frequency_check
    check (recurring_frequency in ('daily', 'monthly', 'quarterly', 'yearly'));

-- Keep all earlier categories valid while allowing the app's current options.
alter table public.expenses
  drop constraint if exists expenses_category_check,
  add constraint expenses_category_check check (category in (
    'amenities', 'carpenter', 'electrical_repairs', 'electricity', 'electricity_bills',
    'gas', 'government_fees', 'housekeeping_cleaning', 'insurance', 'internet',
    'kitchen_supplies', 'laundry_linen', 'legal_professional', 'maintenance_repair',
    'maintenance_repairs', 'marketing', 'mess_supplies', 'miscellaneous', 'painting',
    'pest_control', 'plumbing', 'property_supplies', 'property_tax', 'repairs',
    'security_services', 'software_saas', 'software_services', 'staff_salary',
    'transportation', 'waste_management', 'water'
  ));

commit;
