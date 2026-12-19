import assert from "node:assert/strict";
import test from "node:test";
import { buildSubscriptionInvoice, invoiceHtml } from "../src/lib/invoice";

const order = {
  plan: "starter" as const,
  receipt: "ND-123",
  razorpay_order_id: "order_123",
  razorpay_payment_id: "pay_123",
  amount_paise: 48435,
  status: "paid",
  created_at: "2026-12-01T18:29:00Z",
  updated_at: "2026-12-01T18:31:00Z",
  notes: null,
};

test("subscription invoices bill NestDesk only, including older orders without plan snapshots", () => {
  const invoice = {
    ...buildSubscriptionInvoice(order),
    tenant_name: "Owner Name",
    hostel_name: "Example Hostel",
    hostel_address: "12 Test Road",
  };
  const html = invoiceHtml(invoice);
  assert.match(html, /Billed To<\/div>\s*<div class="tenant-name">NestDesk<\/div>\s*<hr/);
  assert.doesNotMatch(html, /Owner Name|Example Hostel|12 Test Road/);
  assert.match(html, /Starter/);
  assert.match(html, /Monthly/);
  assert.match(html, /₹484\.35/);
  assert.match(html, /pay_123/);
  assert.equal(invoice.paid_on, order.updated_at);
});

test("a custom subscription name and receipt are text, not billing identities or markup", () => {
  const html = invoiceHtml(buildSubscriptionInvoice({
    ...order,
    plan: "institution",
    receipt: "ND-<123>",
    notes: { billing_cycle: "yearly", purchased_plan_name: "Campus & <Plus>" },
  }));
  assert.match(html, /Campus &amp; &lt;Plus&gt;/);
  assert.match(html, /ND-&lt;123&gt;/);
  assert.doesNotMatch(html, /<Plus>|<123>/);
  assert.match(html, /Yearly/);
  assert.match(html, /Billed To<\/div>\s*<div class="tenant-name">NestDesk<\/div>\s*<hr/);
});

test("rent invoices still bill the tenant at the property", () => {
  const html = invoiceHtml({
    tenant_name: "Asha",
    hostel_name: "Example Hostel",
    hostel_gst_number: "ABC123",
    room_number: "202",
    month: "2026-12",
    paid_on: order.updated_at,
    amount: 7500,
    status: "paid",
  });
  assert.match(html, /Billed To<\/div>\s*<div class="tenant-name">Asha<\/div>/);
  assert.match(html, /Room 202 · Example Hostel/);
  assert.match(html, /ABC123/);
  assert.match(html, /Billing Period/);
});
