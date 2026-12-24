import test from "node:test";
import assert from "node:assert/strict";
import {
  ADMIN_ROLES,
  canAdmin,
  hasRecentStaffFactor,
  permissionForAdminPath,
} from "../src/lib/admin/permissions";

test("administration is separated from support, sales, audit and finance", () => {
  for (const role of ADMIN_ROLES) {
    assert.equal(canAdmin(role, "overview"), true);
    assert.equal(canAdmin(role, "access"), role === "administrator");
    assert.equal(canAdmin(role, "viewAs"), role === "administrator" || role === "support");
    assert.equal(canAdmin(role, "customers"), role === "administrator" || role === "support");
    assert.equal(canAdmin(role, "credits"), role === "administrator" || role === "finance");
    assert.equal(canAdmin(role, "audit"), role === "administrator" || role === "auditor");
  }
});

test("nested customer screens inherit their module permission and unknown routes are not granted", () => {
  assert.equal(permissionForAdminPath("/admin/owners/example"), "customers");
  assert.equal(permissionForAdminPath("/admin/tenants/example?tab=receipts"), "customers");
  assert.equal(permissionForAdminPath("/admin/payments?view=disputes"), "operations");
  assert.equal(permissionForAdminPath("/admin/subscriptions"), "billing");
  assert.equal(permissionForAdminPath("/admin/view-as?role=owner"), "viewAs");
  assert.equal(permissionForAdminPath("/admin/"), "overview");
  for (const route of ["/admin/unknown", "/admin/constructor", "/admin/__proto__", "/dashboard"]) {
    assert.equal(permissionForAdminPath(route), null);
  }
});

test("a recently timestamped authenticator entry is required for privileged actions", () => {
  const now = 1000;
  assert.equal(hasRecentStaffFactor([{ method: "mfa/totp", timestamp: now }], now), true);
  assert.equal(hasRecentStaffFactor([{ method: "totp", timestamp: now - 120 }], now), true);
  assert.equal(hasRecentStaffFactor([{ method: "totp", timestamp: now - 121 }], now), false);
  assert.equal(hasRecentStaffFactor([{ method: "totp", timestamp: now + 31 }], now), false);
  assert.equal(hasRecentStaffFactor([{ method: "password", timestamp: now }], now), false);
  assert.equal(hasRecentStaffFactor(["totp"], now), false);
  assert.equal(hasRecentStaffFactor(undefined, now), false);
});
