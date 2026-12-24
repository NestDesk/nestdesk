import Link from "next/link";
import { requireAdminPage } from "../../../lib/admin/access";
import { eligibleCases, resolvePreviewScope, targetSchema } from "../../../lib/admin/preview";
import { createAdminClient } from "../../../lib/supabase/admin";
import { PreviewForm } from "./PreviewForm";

export default async function ViewAsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { user, role } = await requireAdminPage("viewAs");
  const query = await searchParams;
  const target = targetSchema.safeParse(query);
  const admin = createAdminClient();
  const scope = target.success ? await resolvePreviewScope(admin, target.data) : null;
  if (!scope || scope.identity === user.id) {
    return (
      <section className="space-y-3 rounded-2xl border bg-card p-6">
        <h1 className="text-xl font-semibold">Preview unavailable</h1>
        <p className="text-sm text-muted-foreground">
          Choose a property belonging to an onboarded owner or an active stay with a linked login. Pending,
          former and unlinked residents have no active stay to preview.
        </p>
        <Link href="/admin/inbox" className="inline-block text-sm font-medium text-primary">
          Return to inbox →
        </Link>
      </section>
    );
  }
  const cases = await eligibleCases(admin, scope, user.id, role);
  const record = "/admin/" + scope.target.role + "s/" + scope.target.id;
  if (cases.error || !cases.data.length) {
    return (
      <section className="space-y-3 rounded-2xl border bg-card p-6">
        <h1 className="text-xl font-semibold">An open support case is required</h1>
        <p className="text-sm text-muted-foreground">
          {cases.error
            ? "Case access is unavailable. Check the cases migration and try again."
            : "Create a case for this exact account or claim an existing one in the inbox. Support staff can only preview cases assigned to them."}
        </p>
        <div className="flex flex-wrap gap-4 text-sm font-medium text-primary">
          {!cases.error && (
            <Link href={"/admin/inbox?new=1&" + scope.target.role + "=" + scope.target.id}>
              Create linked case →
            </Link>
          )}
          <Link href="/admin/inbox">Open inbox</Link>
          <Link href={record}>Return to record</Link>
        </div>
      </section>
    );
  }
  const selected = cases.data.find((row) => row.id === query.case)?.id;
  return (
    <PreviewForm
      key={scope.target.id + scope.property.id + selected}
      target={scope.target}
      heading={scope.name}
      property={scope.property.name}
      cases={cases.data}
      selected={selected}
      back={record}
    />
  );
}
