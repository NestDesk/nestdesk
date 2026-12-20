import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import { NextRequest, NextResponse } from "next/server";
import { POST as register } from "../src/app/api/auth/register/route";
import { POST as requestPhone } from "../src/app/api/auth/phone-otp/request/route";
import { POST as verifyPhone } from "../src/app/api/auth/phone-otp/verify/route";
import { getPendingEmailVerification, setPendingEmailVerificationCookie } from "../src/lib/auth";
import { createEmailVerificationToken, verifyPhoneVerificationToken } from "../src/lib/otp/token";

const email = "owner@example.invalid";
const url = "https://test.invalid";

function useTestEnvironment(t: TestContext) {
  const previous = process.env;
  process.env = {
    ...previous, NEXT_PUBLIC_SUPABASE_URL: url, NEXT_PUBLIC_SUPABASE_ANON_KEY: "test",
    SUPABASE_SERVICE_ROLE_KEY: "test", MSG91_ENABLED: "false", DEV_OTP_CODE: "234567",
    OTP_SIGNING_SECRET: "owner-registration-test-only",
  };
  t.after(() => { process.env = previous; });
}

function post(body: object) {
  return new NextRequest(url, { method: "POST", body: JSON.stringify(body) });
}

test("only a current server-issued email verification is accepted for signup", (t) => {
  useTestEnvironment(t);
  const response = NextResponse.next();
  setPendingEmailVerificationCookie(response, email.toUpperCase());
  const [{ name, value }] = response.cookies.getAll();
  const request = post({});
  request.cookies.set(name, value);
  assert.equal(getPendingEmailVerification(request), email);
  for (const invalid of [value + "x", createEmailVerificationToken(email, Date.now() - 1), email + "|" + (Date.now() + 60000)]) {
    request.cookies.set(name, invalid);
    assert.equal(getPendingEmailVerification(request), null);
  }
});

test("verification works without a dedicated OTP key and is isolated per deployment", (t) => {
  useTestEnvironment(t);
  delete process.env.OTP_SIGNING_SECRET;
  delete process.env.NEXTAUTH_SECRET;
  delete process.env.CRON_SECRET;
  process.env.SUPABASE_SERVICE_ROLE_KEY = "a".repeat(32);
  const response = NextResponse.next();
  setPendingEmailVerificationCookie(response, email);
  const [{ name, value }] = response.cookies.getAll();
  const request = post({});
  request.cookies.set(name, value);
  assert.equal(getPendingEmailVerification(request), email);
  process.env.SUPABASE_SERVICE_ROLE_KEY = "b".repeat(32);
  assert.equal(getPendingEmailVerification(request), null);
});

test("owner signup starts a session without a second metadata write and phone verification stays bound to the requested number", async (t) => {
  useTestEnvironment(t);
  const calls: string[] = [];
  t.mock.method(globalThis, "fetch", async (input: string, init: RequestInit) => {
    const path = new URL(input).pathname;
    calls.push(path);
    if (path === "/auth/v1/signup") {
      const { data } = JSON.parse(String(init.body));
      assert.deepEqual(data, { role: "owner", full_name: "New Owner", name: "New Owner" });
      return Response.json({
        access_token: "test", refresh_token: "test", token_type: "bearer", expires_in: 3600,
        user: { id: "new-owner", email, user_metadata: data },
      });
    }
    if (path === "/rest/v1/consent_records") return new Response(null, { status: 201 });
    assert.ok(path === "/rest/v1/owners" || path === "/rest/v1/tenants");
    return Response.json([]);
  });

  const verification = NextResponse.next();
  setPendingEmailVerificationCookie(verification, email);
  const request = post({ email, fullName: "New Owner", password: "Test!123", consentGiven: true });
  const [{ name, value }] = verification.cookies.getAll();
  request.cookies.set(name, value);
  const signup = await register(request);
  assert.equal(signup.status, 200);
  assert.equal((await signup.json()).requiresEmailConfirmation, false);
  assert.ok(signup.cookies.getAll().some((cookie) => cookie.name.startsWith("sb-") && cookie.value));
  assert.equal(signup.cookies.get(name)?.value, "");
  assert.deepEqual(calls, ["/auth/v1/signup", "/rest/v1/consent_records"]);

  const phone = { phone: "9000000000", purpose: "register-owner-phone" };
  const challenge = await requestPhone(post(phone));
  assert.equal(challenge.status, 200);
  const { reqId } = await challenge.json();
  const code = { ...phone, reqId, otpCode: "234567" };
  assert.equal((await verifyPhone(post({ ...code, phone: "9000000001" }))).status, 400);
  const result = await verifyPhone(post(code));
  assert.equal(result.status, 200);
  const proof = verifyPhoneVerificationToken((await result.json()).phoneVerificationToken);
  assert.equal(proof.phoneE164, "+919000000000");
  assert.equal(proof.purpose, phone.purpose);
});
