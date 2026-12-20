import { isPropertyCode } from "../property-code";
import { formatPropertyAddress } from "../property-types";

type InviteProperty = {
  name: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  is_active: boolean;
  tenant_join_token: string | null;
  property_code: string | null;
};

export type TenantInvite = {
  name: string;
  address: string;
  token: string;
  code?: string;
};

export function tenantInvites(properties: InviteProperty[]): TenantInvite[] {
  return properties.flatMap((property) => {
    const token = property.tenant_join_token;
    if (!property.is_active || !token?.trim() || token.length > 64) return [];
    const code = property.property_code?.trim().toUpperCase();
    return [{
      name: property.name.trim().replace(/\s+/g, " "),
      address: formatPropertyAddress(property),
      token,
      code: code && isPropertyCode(code) ? code : undefined,
    }];
  });
}

export function tenantJoinUrl(origin: string, tokenOrCode: string) {
  return new URL(`/join/${encodeURIComponent(tokenOrCode)}`, origin).href;
}

export function whatsAppInviteUrl(origin: string, invite: TenantInvite) {
  // WhatsApp prefilled messages are plain text. Keep a single short URL and
  // put the registration, QR and manual entry actions on the invitation page.
  const message = [
    `You're invited to join ${invite.name} on NestDesk.`,
    invite.address,
    invite.code && `Property code: ${invite.code}`,
    "\nOpen your invite to register or view the QR code:",
    tenantJoinUrl(origin, invite.code ?? invite.token),
  ].filter(Boolean).join("\n");

  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}
