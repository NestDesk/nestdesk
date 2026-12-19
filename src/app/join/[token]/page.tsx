import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Building2, CheckCircle2, MapPin } from "lucide-react";
import { AccountFrame } from "../../../components/auth/AccountFrame";
import { Button } from "../../../components/ui/button";
import { createAdminClient } from "../../../lib/supabase/admin";
import { PROPERTY_TYPE_LABELS } from "../../../lib/property-types";

export default async function TenantJoinPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!token || token.length > 64) notFound();

  const admin = createAdminClient();
  const { data: hostel, error } = await admin
    .from("hostels")
    .select("id, name, property_type, address, city, state, is_active")
    .eq("tenant_join_token", token)
    .maybeSingle();

  if (error) throw new Error("Could not load the property invitation.");
  if (!hostel?.is_active) notFound();

  const query = { token, hostel: hostel.id };
  return (
    <AccountFrame mode="tenant">
      <div className="account-heading">
        <h1>Confirm your property</h1>
        <p>Check the name and address before you register.</p>
      </div>
      <div className="rounded-xl border p-5">
        <div className="flex items-center gap-3">
          <Building2 className="size-11 shrink-0 rounded-xl bg-accent p-2.5 text-primary" />
          <div>
            <h2 className="text-lg font-semibold leading-snug tracking-tight">{hostel.name}</h2>
            <p className="mt-0.5 text-[13px] text-muted-foreground">{PROPERTY_TYPE_LABELS[hostel.property_type] ?? hostel.property_type}</p>
          </div>
        </div>
        <p className="mt-4 flex gap-2 border-t pt-4 text-sm text-muted-foreground">
          <MapPin className="mt-0.5 size-4 shrink-0" />
          {[hostel.address, hostel.city, hostel.state].filter(Boolean).join(", ")}
        </p>
        <p className="mt-3 flex items-center gap-2 text-[13px] font-medium text-success">
          <CheckCircle2 className="size-4" /> Accepting registrations
        </p>
      </div>
      <p className="my-5 text-[13px] leading-relaxed text-muted-foreground">
        Have your phone and both sides of your ID ready. Your property owner will review your registration.
      </p>
      <Button asChild className="h-12 w-full">
        <Link href={{ pathname: "/tenant/register", query }}>Create tenant account <ArrowRight /></Link>
      </Button>
      <p className="account-footer">Not your property? <Link href="/join">Check another code</Link></p>
      <p className="account-footer !mt-1">Already registered? <Link href={{ pathname: "/login", query }}>Sign in</Link></p>
    </AccountFrame>
  );
}
