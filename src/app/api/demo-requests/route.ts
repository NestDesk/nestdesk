import { NextRequest, NextResponse } from "next/server";
import { demoRequestSchema, getDemoRequestFieldErrors } from "../../../lib/demo-requests";
import { createAdminClient } from "../../../lib/supabase/admin";

export async function POST(request: NextRequest) {
  const body: unknown = await request.json().catch(() => null);
  const parsed = demoRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please check your details and try again.", fieldErrors: getDemoRequestFieldErrors(parsed.error) },
      { status: 400 },
    );
  }

  try {
    const { error } = await createAdminClient().from("sales_leads").insert({
      contact_name: parsed.data.contactName,
      contact_email: parsed.data.contactEmail,
      contact_phone: parsed.data.contactPhone,
      institution_name: parsed.data.propertyName || null,
      request_type: "demo",
    });
    if (error) throw error;
  } catch (error) {
    console.error("Failed to save demo request", error);
    return NextResponse.json(
      { error: "We couldn't send your request. Please try again." },
      { status: 500 },
    );
  }

  return NextResponse.json({ success: true });
}
