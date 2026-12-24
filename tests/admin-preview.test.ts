import test from "node:test";
import assert from "node:assert/strict";
import type { SupabaseClient } from "@supabase/supabase-js";
import { eligibleCases, resolvePreviewScope, targetSchema } from "../src/lib/admin/preview";

// A small in-memory query adapter exercises the real scope predicates without
// using a customer database or Auth session.
function records() {
  const rows: Record<string, Record<string, unknown>[]> = {
    owners: [{ id: "A", user_id: "owner", onboarding_completed: true }],
    hostels: [
      { id: "P", owner_id: "A" },
      { id: "Q", owner_id: "B" },
    ],
    tenants: [
      { id: "T", owner_id: "A", hostel_id: "P", status: "active", auth_user_id: "tenant", deleted_at: null },
      {
        id: "former",
        owner_id: "A",
        hostel_id: "P",
        status: "moved_out",
        auth_user_id: "other",
        deleted_at: null,
      },
      {
        id: "unlinked",
        owner_id: "A",
        hostel_id: "P",
        status: "active",
        auth_user_id: null,
        deleted_at: null,
      },
    ],
    admin_cases: [
      { id: "own", tenant_id: "T", owner_id: null, team: "support", assigned_to: "staff", status: "open" },
      { id: "other", tenant_id: "T", owner_id: null, team: "support", assigned_to: "other", status: "open" },
      {
        id: "closed",
        tenant_id: "T",
        owner_id: null,
        team: "support",
        assigned_to: "staff",
        status: "resolved",
      },
      { id: "owner", tenant_id: null, owner_id: "A", team: "support", assigned_to: "staff", status: "open" },
    ],
  };
  return {
    from(table: string) {
      let data = rows[table];
      return {
        select() {
          return this;
        },
        eq(field: string, value: unknown) {
          data = data.filter((r) => r[field] === value);
          return this;
        },
        is(field: string, value: unknown) {
          return this.eq(field, value);
        },
        in(field: string, values: unknown[]) {
          data = data.filter((r) => values.includes(r[field]));
          return this;
        },
        order() {
          return { data };
        },
        maybeSingle() {
          return { data: data[0] ?? null };
        },
      };
    },
  } as unknown as SupabaseClient;
}

test("an owner preview requires one exact property in their portfolio", async () => {
  const db = records();
  assert.equal(
    targetSchema.safeParse({ role: "owner", id: "6ba7b810-9dad-11d1-80b4-00c04fd430c8" }).success,
    false,
  );
  assert.equal(await resolvePreviewScope(db, { role: "owner", id: "A", property: "Q" }), null);
  const owner = await resolvePreviewScope(db, { role: "owner", id: "A", property: "P" });
  assert.ok(owner);
  const cases = await eligibleCases(db, owner, "staff", "support");
  assert.deepEqual(
    cases.data?.map((row) => row.id),
    ["owner"],
  );
});

test("tenant cases are restricted by active stay, identity, team, assignment and status", async () => {
  const db = records();
  for (const id of ["former", "unlinked", "missing"]) {
    assert.equal(await resolvePreviewScope(db, { role: "tenant", id }), null);
  }
  const tenant = await resolvePreviewScope(db, { role: "tenant", id: "T" });
  assert.ok(tenant);
  const support = await eligibleCases(db, tenant, "staff", "support");
  assert.deepEqual(
    support.data?.map((row) => row.id),
    ["own"],
  );
  const administrator = await eligibleCases(db, tenant, "staff", "administrator");
  assert.deepEqual(
    administrator.data?.map((row) => row.id),
    ["own", "other"],
  );
});
