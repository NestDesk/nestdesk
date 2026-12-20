import assert from "node:assert/strict";
import test from "node:test";
import { tenantInvites, tenantJoinUrl, whatsAppInviteUrl } from "../src/lib/messaging/tenant-invite";

const origin = "https://example.invalid";
const property = {
  name: "Sunrise & Co. #1", address: "5 Market Road, Lucknow", city: "Lucknow",
  state: "Uttar Pradesh", pincode: "226010", is_active: true,
  tenant_join_token: "a+b", property_code: "sc-12345678",
};

test("only active properties with a usable join token appear in the dashboard picker", () => {
  const options = tenantInvites([
    { ...property, is_active: false }, { ...property, tenant_join_token: null },
    { ...property, tenant_join_token: " " }, { ...property, tenant_join_token: "x".repeat(65) },
    property, { ...property, name: "Second", tenant_join_token: "another", property_code: "S-87654321" },
  ]);
  assert.equal(options.length, 2);
  const second = new URL(whatsAppInviteUrl(origin, options[1])).searchParams.get("text")!;
  assert.match(second, /Second/);
  assert.match(second, /S-87654321/);
  assert.doesNotMatch(second, /Sunrise|SC-12345678/);
});

test("WhatsApp gets one short invitation link instead of separate action URLs", () => {
  const [invite] = tenantInvites([property]);
  const share = new URL(whatsAppInviteUrl(origin, invite));
  assert.equal(share.origin, "https://wa.me");
  assert.equal(share.pathname, "/");
  assert.deepEqual([...share.searchParams.keys()], ["text"]);
  const message = share.searchParams.get("text")!;
  assert.ok(message.includes(property.name));
  assert.ok(message.includes("5 Market Road, Lucknow, Uttar Pradesh, 226010"));
  assert.ok(message.includes("SC-12345678"));
  assert.deepEqual(message.match(/https:\/\/\S+/g), [origin + "/join/SC-12345678"]);
  assert.doesNotMatch(message, /\*|\?qr=|a%2Bb/);
});

test("legacy properties without a valid code still share the working link and QR", () => {
  for (const property_code of [null, "", "legacy"]) {
    const [invite] = tenantInvites([{ ...property, property_code }]);
    const message = new URL(whatsAppInviteUrl(origin, invite)).searchParams.get("text")!;
    assert.doesNotMatch(message, /Property code|undefined|legacy/);
    assert.equal(tenantJoinUrl(origin, invite.token), origin + "/join/a%2Bb");
    assert.deepEqual(message.match(/https:\/\/\S+/g), [tenantJoinUrl(origin, invite.token)]);
  }
});
