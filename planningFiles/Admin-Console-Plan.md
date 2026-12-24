# NestDesk · Company admin redesign

**Decision draft · 22 December 2026 · Planning only**  
[Open the clickable concept](./Admin-Console-Concept.html) · Fictional records only. Try **Inbox → Payment captured, plan not active**, then search **Riya** or **ND-104** and try **View as**. The demo illustrates a subset of screens, not a connected admin or security implementation.

## 1. What the console is for

NestDesk operates a software business. Owners operate properties. Tenants use those properties. **Do not merge their money, responsibilities or permissions.** The home screen should answer four questions: Did we collect money? Are owners getting value? Which customers need help? Who is handling it?

- **Company**: subscription receipts, cash-paying owners, product activation, renewals, support and system failures. Primary view for the founder.
- **Managed portfolio**: owners’ properties, stays, beds, rent, maintenance and notices. A measure of adoption and customer impact, not NestDesk revenue or NestDesk’s own expenses.
- **My work**: assigned cases, unassigned urgent cases, overdue follow-ups and approvals. Default for support/operations. Finance starts in billing exceptions; Sales starts with follow-ups. These are saved views of the same records, not separate dashboards with different totals.

**Proposed success criteria:** identify a customer from anywhere in one result selection; go from any KPI to its records in one click, then to context in one more; answer “why didn’t my plan activate?” without switching accounts. Privileged changes keep their confirmations. Measure actual time to identify, time to diagnose, and backtracking before and after rollout. No current speed or click baseline is assumed.

## 2. Findings from the current implementation

This is a source review, not a production-data audit or live access test. Verify deployment and data coverage before publishing numbers. Keep the existing sales, plans, credits, property occupancy and subscription tools; reorganize them around customer records.

| Priority | Current behavior and consequence | Design / engineering correction |
|---|---|---|
| **P0 · access** | The [occupancy handler](../src/app/api/admin/owners/%5BownerId%5D/occupancy/route.ts) uses the [privileged client](../src/lib/supabase/admin.ts) and selects tenant contact and rent details without checking the caller. The [proxy](../src/proxy.ts) bypasses API paths. An admin page guard does not protect that handler. | First, enforce admin authorization in the handler, before data access, minimize returned fields and verify all admin endpoints. Review available logs for unexpected access; this finding alone does not establish that anyone accessed data. |
| **P0 · accountability** | [Layout](../src/app/admin/layout.tsx), proxy and most [admin handlers](../src/app/api/admin/) repeat a single email check. [Audit](../src/app/admin/audit/page.tsx) shows the latest 150 events. | Named staff accounts, centralized server permissions, strong authentication, scoped audit history and immediate revocation before staff access or View as. |
| **P0 · money** | [Manual credits](../src/app/api/admin/credits/route.ts) read and update a balance separately from ledger and audit writes. Deletion removes the original transaction. Concurrent updates or failed inserts could leave inconsistent balances. | One database transaction, owner lock, idempotency key, mandatory reason and audit. Reverse by adding a linked compensating entry; preserve originals. Make [custom plan replacement](../src/app/api/admin/owners/%5BownerId%5D/assign-plan/route.ts) atomic too. |
| **P1 · reporting** | [Overview](../src/app/admin/page.tsx) and [KPI API](../src/app/api/admin/kpis/route.ts) duplicate logic. A status-only subscription count is described as paid; owner plan labels and current access can differ. [Owner status](../src/app/admin/owners/page.tsx) calls completed onboarding “Active.” | Share definitions. Separate setup, recent product use, effective access, funding and renewal. A ₹299 Starter term fully funded by welcome credit gives access but brings in ₹0 of new cash. |
| **P1 · billing** | [Subscriptions](../src/app/admin/subscriptions/page.tsx) uses order creation date for period receipts; the paged receipts query does not apply that date range. It looks up the owner’s latest subscription for old purchases. [Settlement](../src/lib/subscription-settlement.ts) can flag a captured payment for review while the order is not paid; paid-only views miss it. | Use immutable payment/activation timestamps, one predicate per card and list, explicit order-to-term links, and a dedicated **Captured, not activated** queue. Never ask a customer to pay again until reconciled. |
| **P1 · portfolio** | [Rent totals](../src/app/admin/payments/page.tsx) sum status rows by payment date. A stay with no receipt can still owe rent. Owner occupancy counts all linked tenant rows in a room, even if not active. [Properties](../src/app/admin/properties/page.tsx) groups stored room statuses rather than active assignments. | Show recorded receipts separately from calculated dues. Reuse stay and occupancy rules; exclude non-active assignments, show unavailable beds and flag conflicts. |
| **P1 · navigation** | [Eleven links](../src/components/admin/AdminSidebar.tsx), no tenant directory, no global lookup, no company support inbox or real customer preview. Owner details are inside a menu. [Property search](../src/app/admin/properties/PropertiesTableClient.tsx) filters just the newest 100; [lead counts](../src/app/admin/leads/page.tsx) reduce the loaded batch. Notices/maintenance stop at 100 and several payment lists at 20. | Server search and pagination, accurate counts, deep links and connected records. Label a recent sample as a sample. Replace silent zero/empty fallbacks for failed reads with unavailable, retry and last-good timestamp. |

## 3. Screen map and presentation

| Navigation | Primary layout | Main decision / action |
|---|---|---|
| **Overview** | Four company KPIs → ranked inbox beside activation funnel → portfolio strip. Secondary trend view: receipts vs previous equivalent period, renewals and retention. | What changed, why, and which records explain it? |
| **Inbox** | All / Mine / Unassigned / Overdue / Waiting / Approvals. Rows show severity, issue, entity, assignee, age, deadline and next action. | Claim, investigate, escalate, snooze to an explicit date, resolve or reopen. |
| **Customers** | Owners · Properties · Tenants. Searchable tables → quick panel → full record if needed. | Diagnose account, setup, stay, billing or portal access. |
| **Company billing** | Orders & exceptions · Terms & renewals · Plans & offers · Credits · Reconciliation. | Match payment to access, explain charges, offer a custom plan, review adjustments. |
| **Growth** | Leads · Onboarding · Adoption · Retention. Funnel by signup cohort; separate sales-led and self-serve. | Prioritize stalled accounts and future renewals. |
| **Property operations** | Rent & receipts · Occupancy · Maintenance · Notices · Feature use. | Inspect impact and discrepancies. Leave day-to-day property decisions with owners. |
| **Platform** | Message delivery · Jobs · Webhooks · Data quality. Separate notice, maintenance, reminder, invite and OTP outcomes. | Identify provider incidents, affected accounts and safe retry options. |
| **Governance** | People & permissions · Access sessions · Audit · Privacy requests · Export history. | Review privileged changes, revoke sessions, follow a request to completion. |

**Interaction rules**

- Permanent search (Ctrl/⌘ K) across normalized mobile/email, owner or tenant name, property name/code, stay ID, case ID, receipt, order and gateway reference. Exact IDs first. Group by entity, mask contacts, show property/room/status, distinguish a login from the business or stay. No automatic merges based on phone/name. Avoid raw search terms in URLs and analytics.
- Each entity has one permanent detail URL. A side panel shows identity, issue, related records, timeline and permitted next actions without losing the current table; back restores filters, scroll and focus. Use a full-screen sheet on phones. A row opens details; the overflow menu is for secondary actions, not basic navigation.
- Keep the current mint/teal branding. White surfaces, strong type, aligned INR figures, one accent and labeled severity states. One compact header, no repeated hero cards. Use explicit “as of” vs “during,” change vs a comparable period, and last refresh. Charts include an equivalent table. Desktop: two-column work area; mobile: search, urgent items, 2×2 KPIs and stacked records. Keyboard focus, non-colour status labels, accessible dialogs and dark theme parity.
- Saved filters: “No property after 48h”, “Paid but inactive”, “Welcome ends in 3 days”, “Renewing in 7 days”, “Pending stay over 48h”, “Failed reminders”, “Unassigned urgent”. Thresholds are starting proposals, not existing promises. Only show filters that apply; e.g. city filters properties, not the full value of a multi-city subscription.
- Empty, no-match, stale, unavailable and permission-denied are different states. A zero must mean the query succeeded. Exports follow the same permission, filter and cutoff as the table; mask by default, log downloads and expire links.

## 4. Customer records and support

| Record | Above the fold | Deeper tabs and permitted actions |
|---|---|---|
| **Owner** | Name/ID, masked contact, verification, setup stage, last meaningful use, current plan & expiry, funding, limits used, active properties/stays, open cases. | Properties & rooms, tenants, orders/terms, credits, product history, cases, audit. Check setup blockers, follow up, send a verified recovery link where supported, **offer** a custom plan, request credit/reversal or access restriction. Show affected users and consequences first. Offering a plan is not activation. |
| **Property** | Name/code, owner, city/type, availability, usable/occupied beds, pending residents, rent recorded, open issues. | Floor/room map, unassigned residents, billing configuration, receipts/dues, maintenance and delivery history. Show conflicts and link to owner; don’t silently move residents or change rent. |
| **Tenant / stay** | Name/ID, masked contact, linked login/verification, pending/active/rejected/moved out, owner, property, room, dates, paid-through and balance as of today. | Join/invite timeline, profile completion and verification status (not identity documents), ledger, deposit status if recorded, reminders, maintenance and cases. Diagnose a missing login link, wrong property, pending approval or rent mismatch. Escalate financial/tenancy corrections to the owner; never approve a stay as the customer. |
| **Order / receipt** | Type: NestDesk subscription or tenant rent. ID, amount, timestamp, status, linked owner/property/stay. | For plans: price snapshot → credits by source → gateway evidence → activation → term. For rent: receipt → coverage period → disputed/paid → balance. No shared generic “Payments” amount. |

Keep former records distinct and permissioned. The [schema](../supabase/migrations/prod/prod_schema.sql) defines a unique tenant auth link; do not promise a complete multi-stay history without dedicated history data. Show only known associations. A pending record without a portal identity gets diagnostics, not a fabricated session.

### View as owner / tenant

**Default to diagnostics.** If the problem depends on what the customer sees, open a read-only rendering inside the admin area. Do not sign in with their password, obtain their OTP, replace the admin cookie or grant unrestricted write access. The [public demo](../src/lib/owner-preview.ts) is synthetic and the current proxy redirects company admins out of customer areas.

1. From a named case, select owner + property or tenant + exact stay. Confirm identity and purpose, customer authorization or documented support basis, staff permission and recent MFA. The support agent sees the scope and exclusions before starting.
2. Create a short-lived server record bound to the staff session, case, target, scope and reason (proposed 10 minutes). Re-evaluate the staff role, session expiry, resource membership and customer permissions on **every** read. No access to unrelated accounts. No public preview links or cached customer pages.
3. Render the customer layout with approved read-only data. Permanent banner: **Viewing Riya · Cedar House / 204 · Read only · 09:59 · Exit**. Preserve plan restrictions and pending states. Mark redactions; suppress login updates, analytics, “mark read,” sends, changes, payments, downloads, exports, credential resets and background writes.
4. Exit, expiry or revocation ends access everywhere and returns to the original case. Audit start, purpose, staff ID, effective user, scope, accessed surfaces, denials, outcome and end. Redact payloads. An exception or unavailable audit service must not grant access.
5. To make a change, **exit** and invoke an explicit admin action with reason, before/after, confirmation and audit. Require a different approver for high-impact adjustments, account suspension or permanent deletion. If only one staff member exists, keep those actions pending/manual rather than using a shared identity.

| Staff role | Default scope | Restrictions |
|---|---|---|
| Founder / administrator | Business reporting, team, policies and approvals | No implicit impersonation or approval of own risky changes |
| Support | Assigned cases, masked identity, scoped diagnostics | View as only with specific grant; no financial changes or ID files |
| Finance | Company orders, renewal reconciliation, credit requests | No tenant documents or general portal access |
| Sales / customer success | Leads, owner setup and renewal follow-up | No tenant details or balance mutations |
| Platform operations / auditor | Service incidents or read-only audit evidence respectively | No granting themselves access, raw secrets or casual data export |

## 5. How the company runs from this screen

**Daily:** triage urgent items by impact and age; assign a named person and a deadline. **Weekly:** inspect signup drop-off, first cash conversions, upcoming expiries, feature adoption and recurring support causes. **Monthly:** reconcile gateway payments, refunds, credits and access; review retained accounts, costs, access grants and unresolved data gaps. Keep cashflow or profit off the home screen until company expenses, fees, taxes and refunds have reliable sources. Property expenses are not NestDesk costs.

| Trigger → responsible team | Evidence in one place | Resolution evidence |
|---|---|---|
| Captured payment, no matching term → Finance, urgent | Order, payment ID, verified capture, credit quote, current term, settlement review flag. | Link to confirmed activation or reviewed refund outcome. No second charge or blind replay. |
| Tenant cannot enter → Support | Login linkage, verification state, invite validity, stay status, property, last non-sensitive error. | Verified recovery delivered or owner approval confirmed. No OTP shown to staff. |
| “I paid but still owe rent” → Support then property owner | Search receipt; compare stay, billing dates, amount, status, covered-through and today’s prorated balance. | Owner confirms correction or case records why balance remains. No admin edit of tenant cash. |
| Owner stuck in setup → Customer success | Last completed milestone, missing inventory/active resident, plan limits, age. | Next milestone reached or recorded blocker and dated follow-up. |
| Term ending → Customer success | 7/30-day expiries, active residents affected, renewal evidence, welcome balance expiring. | Renewal confirmed, declined with reason, or rescheduled. Never treat a plan switch as customer loss. |
| Institution enquiry → Sales | Lead ID, source, assigned rep, size, stage, last contact, next step and quote. | Link won lead to owner and first cash order. Track lost reason separately from closed. |
| Messaging spike / missed job → Platform operations | Last successful run, eligible/attempted/failed/skipped, flow and provider reason, affected properties. | Fix cause, check duplicates before retry, confirm recovery. Group related failures as one incident. |
| Privacy request → Authorized reviewer | Verified request, scope, status, deadline, holds and reviewer. | Logged disposition and completion evidence; no instant cascade delete. |

**Case lifecycle:** New → Assigned → In progress → Waiting on customer/owner/provider → Resolved → Reopened if needed. Track first response, due time, notes, next step, escalations and outcome. Link related records rather than copying personal data into notes. Deduplicate active alerts by source record + rule; clear automatically only on verified recovery. A property maintenance job is not a NestDesk support case unless escalated.

## 6. Which numbers to trust

Use India business dates. Timestamp ranges are **start inclusive, next day exclusive** in Asia/Kolkata. Date fields such as paid-on are calendar dates. Compare equal elapsed windows, not a partial month against a full month. Snapshot cards stay anchored to the displayed cutoff; changing the activity window must not silently change their meaning. Show source, definition, denominator, freshness and exceptions on drill-down.

| Metric | Definition and action | Readiness |
|---|---|---|
| **Subscription receipts** | Sum verified, matched gateway captures for NestDesk terms in the window, once per payment ID, excluding credits. Show unmatched captures alongside, not silently lost. Gross receipts are not bank settlements, recognized revenue or profit. | Order and settlement data exist. Add immutable capture time and reconcile before using that label; until then label estimates by actual source date. |
| **Cash-paying owners** | Distinct current, non-free owner terms with positive confirmed cash attached, including mixed funding. Show fully credit-funded, grace and unresolved links separately. | Resolve the effective term, deduplicate by owner and link to the correct order. Never use raw active rows or current catalog price. |
| **7-day activation** | Owners in selected signup cohort who created a property, set up usable inventory and activated a first stay within 7 days ÷ cohort owners with 7 full days observed. Exclude staff/test records. Show immature cohort separately. | Backfill known dates only. Record immutable milestones; missing historical evidence is unknown, not failure. |
| **Renewals due ≤7 days** | Current cash-backed owners whose term ends in the next 7 days without confirmed continuation. Show account count, affected stays and term value, not promised income. | Derive from term and replacement history. Group credit-only expiries separately. |
| Growth and retention | Signup → first property → first usable room → active stay → first recorded rent. Separate path: grant → redemption → first cash. Paid retention = starting cash-paying owners still paying at cutoff ÷ starting payers; distinguish lapse, switch and return. | Capture milestone, conversion and term history. Do not count every expired row as churn: [settlement](../supabase/migrations/20261222_owner_welcome_credit.sql) expires superseded terms. |
| Commercial value and cost | Monthly equivalent of active purchased term prices at agreed recurring rates (annual ÷ 12, discounts explicit). Label **monthly plan value**, not guaranteed MRR for prepaid terms. Show cash, promo use, manual credit, proration, outstanding balances and refunds separately. | Validate price snapshots, source split and renewal model first. Add company cost data for gateway, messages, infrastructure, support and acquisition before margins or CAC. |
| Portfolio | Active properties, non-deleted active stays, pending age, move-ins/outs. Sellable bed occupancy = active assignments to usable rooms ÷ their capacity, excluding inactive/maintenance inventory and inactive properties. Flag unassigned, over-capacity or blocked assignments separately. | Current state available. Show the denominator explicitly; [owner summary](../src/lib/dashboard-totals.ts) includes maintenance capacity, so distinguish installed vs sellable before comparing. Historical occupancy requires snapshots. |
| Rent | Sum paid receipts by paid-on date. Separately calculate unpaid coverage through cutoff from start, rent, paid-through and move-out; separate projected month-end from today. Call it overdue only where a due rule has passed. | Reuse [tenant coverage](../src/lib/tenant-directory.ts), [stay balances](../src/lib/tenant-stay.ts) and [payment ledger](../src/lib/payment-ledger.ts). No collection percentage until payments can be reliably allocated to the same due-period cohort. |
| Support and reliability | Unassigned/overdue cases, median and p90 first response and resolution times, reopen rate. Failed sends ÷ attempted sends by channel, skip reasons, latest successful job, unmatched payment age. | Requires case history, job runs and message outcomes. “Accepted” is not “delivered.” |

## 7. Data collection without collecting everything

1. **Operational source of truth:** keep Supabase. Use indexed, permission-scoped database aggregations for totals and server-paginated detail. Build one admin reporting layer for screen, export and drill-through. Reuse [India dates](../src/lib/date.ts), [current plan logic](../src/lib/subscriptions.ts), [credit quotes](../src/lib/welcome-credit.ts), [room state](../src/lib/room-occupancy.ts), [owner impact](../src/lib/owner-impact.ts) and [paged reads](../src/lib/supabase/read-all-pages.ts). No separate warehouse is needed initially.
2. **Record what is missing:** staff grants, case + event history, View as sessions, lead ID/owner link and follow-ups, exact order-to-term identifiers, payment event timestamps/refunds, job runs, delivery events and daily snapshots. Existing [login attempts](../src/lib/rate-limiter.ts) and [consent records](../src/app/api/tenant/register/route.ts) supply limited diagnostics, not full engagement data. Verify which migrations and writers are actually deployed.
3. **Track business outcomes on the server:** signup, property created, room ready, first resident activated, rent recorded, plan purchased/renewed, promo redeemed, message result, support state change. Store event ID/version, occurred time, source, actor type, relevant IDs, outcome and deduplication key. Distinguish customer, staff, preview, test and automation activity. No raw ID numbers, documents, passwords, OTPs, signatures or message bodies in analytics. Keep [notice and maintenance messaging](../src/lib/messaging/) independent.
4. **Reconcile:** keep existing verified [webhook](../src/app/api/razorpay/webhook/route.ts) and settlement path. Handle retries and delayed events without duplicate receipts or access. Daily compare captures ↔ orders ↔ actual terms, credit ledger ↔ balances, active assignments ↔ capacity and totals ↔ details. Send exceptions to Inbox. For missing historical links show “unmatched”; do not guess from latest owner plan.
5. **Freshness targets:** case, order and access checks on demand; operational aggregates within 5 minutes; daily trend snapshots after IST close. Record successful refresh, row count and coverage. Limit retention by purpose, review grants and audit sensitive reveals/exports. No fabricated historical trend or hidden partial sum.

## 8. Delivery order and acceptance

| Release | Scope | Done when |
|---|---|---|
| **0 · Protect and reconcile** | Occupancy guard first, centralized authorization, named staff, audit, transactional adjustments, shared definitions. | Unauthorized access denied across admin routes; no lost/duplicate credits; date, funding, access and occupancy fixtures reconcile. |
| **1 · Find and understand** | New shell, global search, Owners / Properties / Tenants, related panels, trusted overview, drill-down and first review queues. | Find a record older than the first 100; KPI and filtered records match beyond a single page. Phone collisions disambiguate. Back retains context. |
| **2 · Resolve** | Case management, timelines, finance exceptions, workflows, staff permissions, secure read-only View as. | Demonstrate both roles, pending/unlinked stays, timeout, revocation, cross-account denial, no side effects and attributable audit. |
| **3 · Improve the business** | Growth cohorts, credit conversion, sales ownership, renewals, incident tracking, reports, privacy workflows and alerts. | Every alert has an owner and outcome. Metrics distinguish incomplete history from zero. Daily reconciliation discrepancies are visible. |

**Release tests:** annual purchase, fully welcome-funded Starter, mixed payment, superseded subscription, delayed capture across midnight IST, duplicate event, no receipt, advance rent, disputed receipt, move-out, inactive room, two owners with similar names, stale snapshot, failed source and failed audit write. Test desktop, keyboard and mobile flows. Run old and new totals side by side and explain differences before retiring existing routes.

**Proposed decisions for review:** founder-first home; first active stay as the activation milestone; read-only support sessions with separately attributed changes; no unrestricted “log in as customer.” Start with release 0 and the lookup journey rather than redesigning eleven pages independently.

Implementation references: [OWASP: authorization on every request](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html#validate-the-permissions-on-every-request), [Supabase: MFA and assurance levels](https://supabase.com/docs/guides/auth/auth-mfa), [Razorpay: webhook delivery and retries](https://razorpay.com/docs/webhooks/best-practices/).
