import crypto from "node:crypto";

export interface PhoneVerificationPayload {
  phoneE164: string;
  purpose: string;
  exp: number;
  reqId?: string;
}

function getSigningSecret() {
  const candidates = [
    process.env.OTP_SIGNING_SECRET,
    process.env.NEXTAUTH_SECRET,
    process.env.CRON_SECRET,
  ];

  const secret = candidates.find((value) => value && value.trim().length >= 16);

  if (secret) return secret.trim();

  // Older deployments have only the server-side Supabase key. Derive a
  // separate signing key rather than accepting a shared development secret.
  const serverKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (serverKey && serverKey.length >= 32) {
    return Buffer.from(crypto.hkdfSync("sha256", serverKey, "", "nestdesk/verification-tokens/v1", 32));
  }

  throw new Error("OTP_SIGNING_SECRET is missing or too short.");
}

function sign(body: string): string {
  return crypto.createHmac("sha256", getSigningSecret()).update(body).digest("hex");
}

type EmailVerificationPayload = { email: string; purpose: "signup-email"; exp: number };

function createToken(payload: PhoneVerificationPayload | EmailVerificationPayload): string {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${sign(body)}`;
}

function verifyToken(token: string): PhoneVerificationPayload | EmailVerificationPayload {
  const [body, signature, extra] = token.split(".");
  if (!body || !signature || extra !== undefined || !/^[a-f0-9]{64}$/.test(signature)) {
    throw new Error("Invalid verification token format.");
  }

  const expected = sign(body);
  if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) {
    throw new Error("Invalid verification token signature.");
  }

  const payload = JSON.parse(
    Buffer.from(body, "base64url").toString("utf8"),
  ) as PhoneVerificationPayload | EmailVerificationPayload;

  if (!payload.purpose || !Number.isFinite(payload.exp)) {
    throw new Error("Invalid verification token payload.");
  }

  if (Date.now() >= payload.exp) {
    throw new Error("Verification expired. Please request a new code.");
  }

  return payload;
}

export function createPhoneVerificationToken(payload: PhoneVerificationPayload) {
  return createToken(payload);
}

export function verifyPhoneVerificationToken(token: string) {
  const payload = verifyToken(token);
  if (!("phoneE164" in payload) || !payload.phoneE164) {
    throw new Error("Invalid phone verification token.");
  }
  return payload;
}

export function createEmailVerificationToken(email: string, exp: number) {
  return createToken({ email, purpose: "signup-email", exp });
}

export function readVerifiedEmail(token: string) {
  try {
    const payload = verifyToken(token);
    return "email" in payload && payload.purpose === "signup-email" ? payload.email : null;
  } catch {
    return null;
  }
}
