import assert from "node:assert/strict";
import test from "node:test";
import { NextRequest } from "next/server";
import { POST } from "../src/app/api/demo-requests/route";

const valid = {
  contactName: "  Demo Owner  ",
  contactEmail: "  owner@example.com  ",
  contactPhone: "+91 98765-43210",
  propertyName: "  My PG  ",
};

function request(body: unknown) {
  return new NextRequest("https://test.invalid/api/demo-requests", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

test("demo requests validate input and save a labelled sales lead", async (t) => {
  const previous = process.env;
  process.env = { ...previous, NEXT_PUBLIC_SUPABASE_URL: "https://test.invalid", NEXT_PUBLIC_SUPABASE_ANON_KEY: "test", SUPABASE_SERVICE_ROLE_KEY: "test" };
  t.after(() => { process.env = previous; });

  let inserted: unknown;
  const fetchMock = t.mock.method(globalThis, "fetch", async (input: string, init: RequestInit) => {
    assert.equal(new URL(input).pathname, "/rest/v1/sales_leads");
    inserted = JSON.parse(String(init.body));
    return new Response(null, { status: 201 });
  });

  for (const [field, value] of [
    ["contactName", "   "],
    ["contactName", "A"],
    ["contactEmail", "not-an-email"],
    ["contactPhone", "123"],
    ["contactPhone", "+44 9876543210"],
    ["propertyName", "x".repeat(121)],
  ]) {
    const invalid = await POST(request({ ...valid, [field]: value }));
    assert.equal(invalid.status, 400);
    assert.equal(typeof (await invalid.json()).fieldErrors[field], "string");
  }
  assert.equal(fetchMock.mock.callCount(), 0);

  const response = await POST(request(valid));
  assert.equal(response.status, 200);
  assert.deepEqual(inserted, {
    contact_name: "Demo Owner",
    contact_email: "owner@example.com",
    contact_phone: "9876543210",
    institution_name: "My PG",
    request_type: "demo",
  });
});

test("database failures do not report a successful request", async (t) => {
  const previous = process.env;
  process.env = { ...previous, NEXT_PUBLIC_SUPABASE_URL: "https://test.invalid", NEXT_PUBLIC_SUPABASE_ANON_KEY: "test", SUPABASE_SERVICE_ROLE_KEY: "test" };
  t.after(() => { process.env = previous; });
  t.mock.method(console, "error", () => {});
  t.mock.method(globalThis, "fetch", async () => Response.json({ message: "database error" }, { status: 500 }));
  const response = await POST(request(valid));
  assert.equal(response.status, 500);
  assert.doesNotMatch((await response.json()).error, /database error/);
});
