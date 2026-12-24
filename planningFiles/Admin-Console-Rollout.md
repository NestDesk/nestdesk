# Admin console · Deployment and smoke checks

This release changes admin authorization and includes two database migrations. No production migrations are run by the app. Apply to an existing NestDesk database with the normal owner, payment, subscription, custom-plan, credit, tenant, audit and sales tables. Do not replay a full schema dump.

## Rollout

1. Check the target project, take a database backup and confirm that the original company administrator is a verified Supabase Auth user. Use a staging project first. Verify the current role assignments before cutover.
2. Apply [admin access](../supabase/migrations/20261222_admin_access.sql) first. This seeds the verified company account by user ID, without overriding an existing grant or revocation. Confirm at least one intended administrator is active before deploying the application. On a new installation without the original account, a database administrator can seed the intended verified user ID directly in the staff table. The old email fallback is only for installations missing the staff table.
3. Apply [admin operations](../supabase/migrations/20261222_admin_operations.sql). It adds team-scoped cases and history, linked credit reversals, a transactional plan offer function, lead IDs and follow-ups, and summary reporting. Check existing credit event types before applying the new constraint. Use a coordinated deployment: old instances must not issue legacy credit deletions or plan assignments during cutover. No API key belongs in the browser or in migration files.
4. Confirm the PostgREST schema cache has the new objects. The existing latest-paid-billing function is required for stay dues. Welcome metrics are unavailable until the separate welcome promotion is installed. Check authenticator app (TOTP) availability in Supabase Auth. Staff should use dedicated, verified company identities, not customer accounts.
5. Deploy the app. Open **Admin → Team & access**. The first privileged operation offers authenticator enrollment if needed. Review grants and test with a separate staff account. Administrators cannot change their own role. Never share a customer password, staff verification code or enrollment QR.

## Acceptance checks

- Confirm signed-out and normal owner/tenant sessions cannot access admin pages or read privileged records, including occupancy. Confirm sales, support, finance and audit see only their modules. Revoking a staff grant must prevent further reads.
- Compare dashboard and report counts at the same IST cutoff. Subscription receipts use **order creation**, not gateway settlement date. Only unique order/term matches count as cash. A zero-cash welcome term is not a cash-paying owner. Tenant rent must never be included in subscription receipts.
- Search with Ctrl/⌘ K. Check a tenant, an owner with multiple properties, a receipt and an order. Verify sensitive contacts are masked. Check a record beyond the first page. Verify a helper icon with hover, keyboard focus, Enter, Escape and touch.
- From a customer record, create a support case and claim it. Select the appropriate stay or property and start **View as** with a case, reason and staff MFA. This is a read-only diagnostic snapshot, not direct customer login. Resolve/reassign the case, end the session, or revoke it from Team & access. Confirm the next session check closes the preview and that the audit events are present. A session expires after ten minutes even without a client heartbeat.
- In staging, grant and reverse a small credit. The original entry should remain in both ledgers. Confirm retrying the same request cannot apply it twice. Reasons can appear in owner history. An offered custom plan must not change current access.
- Verify lead follow-ups, finance case links and role-appropriate audit filters. Reminder submission is not proof of WhatsApp delivery; missing provider callbacks or scheduler events must not be interpreted as healthy services.

## Operational boundaries

No automatic refunds, bulk customer changes or unrestricted write impersonation are included. The admin inbox stores internal cases; a property maintenance request is not automatically a company case. The activation cohort uses recorded first-activation dates for retained stays. Property and room milestones are **current** setup signals, not historical snapshots. True settlement reporting, cost/profit reporting, full communication delivery and historical retention require additional source data.

If rollout must be paused, suspend privileged writes and preserve the new tables, linked reversals and audit history. Do not restore an older credit writer against the updated ledger without reconciliation.
