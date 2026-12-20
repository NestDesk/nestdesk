import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Building2, CheckCircle2, KeyRound, MapPin } from "lucide-react";
import { AccountFrame } from "../../../components/auth/AccountFrame";
import { TenantInviteQr } from "../../../components/hostels/TenantInviteQr";
import { Button } from "../../../components/ui/button";
import { createAdminClient } from "../../../lib/supabase/admin";
import { isPropertyCode } from "../../../lib/property-code";
import { formatPropertyAddress, PROPERTY_TYPE_LABELS } from "../../../lib/property-types";

export default async function TenantJoinPage({ params }: {
  params: Promise<{ token: string }>;
}) {
  const { token: invite } = await params;
  if (!invite || invite.length > 64) notFound();

  const admin = createAdminClient();
  const byCode = isPropertyCode(invite);
  const { data: hostel, error } = await admin
    .from("hostels")
    .select("id, name, property_type, address, city, state, pincode, is_active, property_code, tenant_join_token")
    .eq(byCode ? "property_code" : "tenant_join_token", byCode ? invite.trim().toUpperCase() : invite)
    .maybeSingle();

  if (error) throw new Error("Could not load the property invitation.");
  if (!hostel?.is_active || !hostel.tenant_join_token) notFound();

  const token = hostel.tenant_join_token;
  const query = { token, hostel: hostel.id };
  return (
    <AccountFrame mode="tenant">
      <div className="account-heading">
        <h1>Join your property</h1>
        <p>Scan the QR code with your phone or create your account below.</p>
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
          {formatPropertyAddress(hostel)}
        </p>
        <TenantInviteQr token={token} />
        {hostel.property_code && isPropertyCode(hostel.property_code) && (
          <p className="mt-3 text-center text-sm">
            Property code: <strong className="font-mono">{hostel.property_code}</strong>
          </p>
        )}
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
      <Button asChild variant="outline" size="sm" className="mt-3 h-11 w-full">
        <Link href="/join"><KeyRound aria-hidden="true" /> Enter a code</Link>
      </Button>
      <p className="account-footer">Already registered? <Link href={{ pathname: "/login", query }}>Sign in</Link></p>
    </AccountFrame>
  );
}
