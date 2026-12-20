import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { retryOwnerPhoneOtp } from "../../../../../lib/otp/service";
import { verifyPhoneVerificationToken } from "../../../../../lib/otp/token";

const retrySchema = z.object({
  reqId: z.string().min(1, "Request ID is required."),
  retryChannel: z.union([z.string(), z.number()]).optional().default("11"), // e.g. "11" for SMS, "12" for WhatsApp
});

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = retrySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Validation failed." },
      { status: 400 },
    );
  }

  try {
    const challenge = verifyPhoneVerificationToken(parsed.data.reqId);
    if (challenge.purpose !== "register-owner-phone-request" || !challenge.reqId) {
      return NextResponse.json({ error: "Please request a new code." }, { status: 400 });
    }
    const result = await retryOwnerPhoneOtp({
      reqId: challenge.reqId,
      retryChannel: parsed.data.retryChannel,
    });

    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to retry OTP." },
      { status: 400 },
    );
  }
}
