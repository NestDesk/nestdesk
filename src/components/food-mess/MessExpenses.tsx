import { ExpenseWorkspace } from "../expenses/ExpenseWorkspace";

export function MessExpenses({ property }: {
  property: { id: string; name: string; city: string | null };
}) {
  return (
    <section className="space-y-3" aria-label="Mess expenses">
      <p className="text-sm text-muted-foreground">
        Track groceries, fuel, staff and catering for <strong className="font-medium text-foreground">{property.name}</strong>.
        These costs are included in financial reports.
      </p>
      <ExpenseWorkspace messProperty={{ id: property.id, name: property.name, location: property.city }} />
    </section>
  );
}
