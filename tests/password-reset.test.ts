import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import { NextRequest, type NextResponse } from "next/server";
import { POST as forgotPassword } from "../src/app/api/auth/forgot-password/route";
import { POST as resetPassword } from "../src/app/api/auth/reset-password/route";
import { GET as callback } from "../src/app/auth/callback/route";
import { proxy } from "../src/proxy";

const origin = "https://www.example.invalid";
const code = "00000000-0000-4000-8000-000000000001";

// Exercise the installed Supabase client's PKCE storage, exchange and session
// cookies. Only the HTTP responses are simulated; no email or account is used.
function recoveryBrowser(t: TestContext, role = "tenant") {
  const previous = process.env;
  process.env = {
    ...previous, NEXT_PUBLIC_APP_URL: origin,
    NEXT_PUBLIC_SUPABASE_URL: "https://test.invalid", NEXT_PUBLIC_SUPABASE_ANON_KEY: "test",
  };
  t.after(() => { process.env = previous; });
  const user = { id: "account", email: "person@example.invalid", user_metadata: { role } };
  const session = { user, access_token: "test", refresh_token: "test", token_type: "bearer", expires_in: 3600 };
  const calls: string[] = [];
  t.mock.method(globalThis, "fetch", async (input: string, init: RequestInit) => {
    const url = new URL(input);
    const body = init.body && JSON.parse(String(init.body));
    const call = `${init.method} ${url.pathname}`;
    calls.push(call);
    switch (call) {
      case "POST /auth/v1/recover":
        assert.equal(url.searchParams.get("redirect_to"), origin + "/auth/callback?next=/reset-password");
        assert.ok(body.code_challenge);
        return Response.json({});
      case "POST /auth/v1/token":
        assert.ok(body.code_verifier);
        assert.equal(body.auth_code, code);
        return Response.json(session);
      case "POST /auth/v1/verify":
        if (body.token_hash === "expired") return Response.json({ message: "Expired" }, { status: 400 });
        return Response.json(session);
      case "GET /auth/v1/user":
      case "PUT /auth/v1/user":
        return Response.json(user);
      case "POST /auth/v1/logout":
        return new Response(null, { status: 204 });
      default:
        throw new Error("Unexpected request: " + call);
    }
  });

  const cookies = new Map<string, string>();
  function request(path: string, body?: object) {
    const req = new NextRequest(new URL(path, origin), body ? { method: "POST", body: JSON.stringify(body) } : {});
    cookies.forEach((value, name) => req.cookies.set(name, value));
    return req;
  }
  function accept(response: NextResponse) {
    for (const { name, value } of response.cookies.getAll()) {
      if (value) cookies.set(name, value);
      else cookies.delete(name);
    }
    return response.headers.get("location");
  }
  async function start() {
    const response = await forgotPassword(request("/api/auth/forgot-password", { email: user.email }));
    assert.equal(response.status, 200);
    accept(response);
  }
  return { request, accept, start, calls };
}

for (const role of ["owner", "tenant"]) {
  test(`${role}: homepage recovery code goes to the new-password form, then signs out`, async (t) => {
    const { request, accept, start, calls } = recoveryBrowser(t, role);
    await start();
    const forwarded = accept(await proxy(request("/?code=" + code)));
    assert.equal(forwarded, origin + "/auth/callback?code=" + code);
    assert.equal(accept(await proxy(request(forwarded))), null);
    const destination = accept(await callback(request(forwarded)));
    assert.equal(destination, origin + "/reset-password");
    assert.equal(accept(await proxy(request(destination))), null);
    const saved = await resetPassword(request("/api/auth/reset-password", { password: "NewPassword1!" }));
    assert.equal(saved.status, 200);
    accept(saved);
    assert.equal(accept(await proxy(request("/login?passwordReset=success"))), null);
    assert.ok(calls.includes("PUT /auth/v1/user"));
    assert.ok(calls.includes("POST /auth/v1/logout"));
  });
}

test("a reset code opened in another browser shows recovery guidance without updating an account", async (t) => {
  const { request, accept, calls } = recoveryBrowser(t);
  const forwarded = accept(await proxy(request("/?code=" + code)));
  assert.ok(forwarded);
  assert.equal(accept(await callback(request(forwarded))), origin + "/forgot-password?error=reset_browser_mismatch");
  assert.deepEqual(calls, []);
});

test("direct token-hash recovery and expired links never fall through to a signed-in dashboard", async (t) => {
  const { request, accept } = recoveryBrowser(t);
  const forwarded = accept(await proxy(request("/reset-password?token_hash=valid&type=recovery")));
  assert.ok(forwarded);
  assert.equal(accept(await callback(request(forwarded))), origin + "/reset-password");
  const error = accept(await callback(request("/auth/callback?token_hash=expired&type=recovery")));
  assert.equal(error, origin + "/forgot-password?error=invalid_or_expired_link");
  assert.equal(accept(await proxy(request(error))), null);
});

test("non-recovery links and ordinary homepage visits keep their normal destinations", async (t) => {
  const { request, accept } = recoveryBrowser(t);
  assert.equal(accept(await proxy(request("/"))), null);
  assert.equal(accept(await callback(request("/auth/callback?type=signup&token_hash=valid"))), origin + "/tenant/dashboard");
});
