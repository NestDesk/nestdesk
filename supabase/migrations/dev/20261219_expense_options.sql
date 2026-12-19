-- Allow the daily schedule supported by the expense form and recurrence worker.
alter table public.expenses
  drop constraint if exists expenses_recurring_frequency_check,
  add constraint expenses_recurring_frequency_check
    check (recurring_frequency in ('daily', 'monthly', 'quarterly', 'yearly'));
