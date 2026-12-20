import { NextRequest, NextResponse } from "next/server";
import { getPostOffices } from "../../../../lib/pincode";

const PINCODE_REGEX = /^\d{6}$/;

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ pincode: string }> },
) {
  const { pincode: routePincode } = await params;
  const pincode = String(routePincode ?? "").trim();
  if (!PINCODE_REGEX.test(pincode)) {
    return NextResponse.json(
      { error: "Enter a valid 6-digit pincode." },
      { status: 400 },
    );
  }

  try {
    const offices = await getPostOffices(pincode);
    const postOffice = offices.find((office) => office.District?.trim() && office.State?.trim());
    if (!postOffice) {
      return NextResponse.json(
        { error: "No postal data found for this pincode." },
        { status: 404 },
      );
    }

    return NextResponse.json({
      city: postOffice.District?.trim() ?? "",
      state: postOffice.State?.trim() ?? "",
    });
  } catch {
    return NextResponse.json({ error: "Unable to check this pincode right now. Please try again." }, { status: 502 });
  }
}
