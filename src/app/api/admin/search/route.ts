import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "../../../../lib/admin/access";
import { caseTeams } from "../../../../lib/admin/cases";
import {
  contactColumns,
  directoryInput,
  maskedContact,
  searchConditions,
  toOne,
  type CustomerSearchHit,
} from "../../../../lib/admin/customers";
import { createAdminClient } from "../../../../lib/supabase/admin";

const input = directoryInput.pick({ search: true });

export async function POST(request: NextRequest) {
  const { denied, permissions, role } = await requireAdmin(["customers", "billing"]);
  if (denied) return denied;

  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success || parsed.data.search.length < 2) {
    return NextResponse.json(
      { error: "Enter at least two characters. Wildcards are not supported." },
      { status: 400 },
    );
  }
  const { search } = parsed.data;
  const admin = createAdminClient();
  const customerAccess = permissions.includes("customers");
  const [owners, tenants, properties, orders, receipts, cases] = await Promise.all([
    admin
      .from("owners")
      .select("id, full_name, email, phone")
      .or(searchConditions(search, contactColumns))
      .order("full_name")
      .order("id")
      .limit(6),
    customerAccess
      ? admin
          .from("tenants")
          .select("id, full_name, status, phone, hostels!tenants_hostel_id_fkey(name), rooms(room_number)")
          .is("deleted_at", null)
          .or(searchConditions(search, contactColumns))
          .order("created_at", { ascending: false })
          .order("id")
          .limit(6)
      : null,
    customerAccess
      ? admin
          .from("hostels")
          .select("id, name, city, property_code, owners(full_name)")
          .or(searchConditions(search, ["name", "property_code"]))
          .order("name")
          .order("id")
          .limit(6)
      : null,
    permissions.includes("billing")
      ? admin
          .from("payment_orders")
          .select("id, receipt, status, plan, owners(full_name)")
          .or(searchConditions(search, ["receipt", "razorpay_order_id", "razorpay_payment_id"]))
          .order("created_at", { ascending: false })
          .order("id")
          .limit(5)
      : null,
    permissions.includes("operations")
      ? admin
          .from("payments")
          .select("id, status, receipt_number, tenants(full_name), hostels(name)")
          .or(searchConditions(search, ["receipt_number", "razorpay_id"]))
          .order("created_at", { ascending: false })
          .order("id")
          .limit(5)
      : null,
    permissions.includes("inbox")
      ? admin
          .from("admin_cases")
          .select("id, title, status, team")
          .in("team", caseTeams(role))
          .or(searchConditions(search, ["title"]))
          .order("created_at", { ascending: false })
          .order("id")
          .limit(5)
      : null,
  ]);

  const hits: CustomerSearchHit[] = [];
  for (const owner of owners.data ?? []) {
    const contact = maskedContact(owner);
    hits.push({
      kind: "Owner",
      id: owner.id,
      name: owner.full_name,
      detail: [contact.email, contact.phone, owner.id.slice(0, 8)].filter(Boolean).join(" · "),
      href: customerAccess ? "/admin/owners/" + owner.id : "/admin/subscriptions?owner=" + owner.id,
    });
  }
  for (const t of tenants?.data ?? []) {
    const room = toOne(t.rooms)?.room_number;
    hits.push({
      kind: "Tenant",
      id: t.id,
      name: t.full_name,
      detail: [
        toOne(t.hostels)?.name,
        room && "Room " + room,
        t.status.replace("_", " "),
        maskedContact({ email: null, phone: t.phone }).phone,
      ]
        .filter(Boolean)
        .join(" · "),
      href: "/admin/tenants/" + t.id,
    });
  }
  for (const p of properties?.data ?? []) {
    hits.push({
      kind: "Property",
      id: p.id,
      name: p.name,
      detail: [p.property_code, p.city, toOne(p.owners)?.full_name].filter(Boolean).join(" · "),
      href: "/admin/properties/" + p.id,
    });
  }
  for (const order of orders?.data ?? []) {
    hits.push({
      kind: "Order",
      id: order.id,
      name: order.receipt || order.id,
      detail: [toOne(order.owners)?.full_name, order.plan, order.status].filter(Boolean).join(" · "),
      href: "/admin/subscriptions?order=" + order.id,
    });
  }
  for (const receipt of receipts?.data ?? []) {
    hits.push({
      kind: "Rent receipt",
      id: receipt.id,
      name: receipt.receipt_number || receipt.id,
      detail: [toOne(receipt.tenants)?.full_name, toOne(receipt.hostels)?.name, receipt.status]
        .filter(Boolean)
        .join(" · "),
      href: "/admin/payments?payment=" + receipt.id,
    });
  }
  for (const item of cases?.data ?? []) {
    hits.push({
      kind: "Case",
      id: item.id,
      name: item.title,
      detail: item.team + " · " + item.status,
      href: "/admin/inbox?case=" + item.id,
    });
  }

  const sources = { owners, tenants, properties, orders, receipts, cases };
  const unavailable = Object.entries(sources)
    .filter(([, result]) => result?.error)
    .map(([name]) => name);
  return NextResponse.json({ hits, unavailable }, { headers: { "Cache-Control": "private, no-store" } });
}
