import { NextResponse } from "next/server";
import { z } from "zod";
import { getOwnerAccount } from "./auth";
import { createAdminClient } from "./supabase/admin";
import { getAuthenticatedUser } from "./supabase/server";

export async function requireOwner() {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

  const owner = await getOwnerAccount(user.id);
  if (!owner) return NextResponse.json({ error: "Owner account not found." }, { status: 403 });
  return owner;
}

export async function requireMessProperty(hostelId: string) {
  const owner = await requireOwner();
  if (owner instanceof NextResponse) return owner;
  if (!z.uuid().safeParse(hostelId).success) {
    return NextResponse.json({ error: "Invalid property." }, { status: 400 });
  }

  const { data: hostel, error } = await createAdminClient()
    .from("hostels")
    .select("id")
    .eq("id", hostelId)
    .eq("owner_id", owner.id)
    .maybeSingle();

  if (error) return NextResponse.json({ error: "Could not verify property." }, { status: 500 });
  if (!hostel) {
    return NextResponse.json({ error: "Property not found or access denied." }, { status: 403 });
  }
  return owner;
}
