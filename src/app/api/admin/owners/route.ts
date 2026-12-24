import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "../../../../lib/admin/access";
import {
  contactColumns,
  directoryInput,
  maskedContact,
  searchConditions,
  toOne,
} from "../../../../lib/admin/customers";
import { getEffectivePlan, isSubscriptionCurrent } from "../../../../lib/subscriptions";
import { createAdminClient } from "../../../../lib/supabase/admin";
import { readCountedPage } from "../../../../lib/supabase/read-all-pages";

const schema = directoryInput.extend({
  setup: z.enum(["complete", "incomplete"]).optional(),
  exactEmail: z.string().trim().email().max(254).optional(),
});

async function lookup(request: NextRequest) {
  const { denied, permissions } = await requireAdmin(["customers", "billing"]);
  if (denied) return denied;

  const body =
    request.method === "GET"
      ? Object.fromEntries(request.nextUrl.searchParams)
      : await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid owner filters." }, { status: 400 });
  const { search, exactEmail, limit, offset, setup } = parsed.data;
  const admin = createAdminClient();

  try {
    const { rows, total } = await readCountedPage(
      (from, to) => {
        let query = admin
          .from("owners")
          .select(
            "id, full_name, email, phone, unused_credit_paise, onboarding_completed, created_at, hostels(count), tenants(count), subscriptions(plan, status, starts_at, ends_at, custom_institution_plans(name))",
            { count: "exact" },
          )
          .eq("tenants.status", "active")
          .is("tenants.deleted_at", null)
          .in("subscriptions.status", ["active", "grace_period"])
          .order("starts_at", { referencedTable: "subscriptions", ascending: false })
          .limit(1, { referencedTable: "subscriptions" })
          .order("created_at", { ascending: false })
          .order("id")
          .range(from, to);
        if (setup) query = query.eq("onboarding_completed", setup === "complete");
        if (exactEmail) query = query.eq("email", exactEmail.toLowerCase());
        else if (search) query = query.or(searchConditions(search, contactColumns));
        return query;
      },
      offset,
      limit,
    );

    const owners = rows.map((owner) => {
      const term = owner.subscriptions?.[0];
      const current = isSubscriptionCurrent(term) ? term : null;
      const plan = getEffectivePlan(current);
      const contact = maskedContact(owner);
      return {
        id: owner.id,
        full_name: owner.full_name,
        email: contact.email,
        ...(permissions.includes("customers")
          ? {
              phone: contact.phone,
              onboarding_completed: owner.onboarding_completed,
              created_at: owner.created_at,
              subscription_starts_at: current?.starts_at ?? null,
              subscription_ends_at: current?.ends_at ?? null,
              custom_plan_name: toOne(current?.custom_institution_plans)?.name ?? null,
            }
          : {}),
        plan,
        plan_label: plan,
        ...(permissions.includes("credits") ? { unused_credit_paise: owner.unused_credit_paise } : {}),
        hostel_count: owner.hostels?.[0]?.count ?? 0,
        active_tenant_count: owner.tenants?.[0]?.count ?? 0,
      };
    });

    return NextResponse.json({ owners, total }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ error: "Could not load owner accounts." }, { status: 500 });
  }
}

export const GET = lookup;
export const POST = lookup;
