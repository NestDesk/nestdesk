import assert from "node:assert/strict";
import test from "node:test";
import { buildSubscriptionInvoice, formatBillingPeriod, invoiceHtml } from "../src/lib/invoice";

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

const rent = {
  hostel_name: "A & B <Lodge>",
  tenant_name: "Lee <Tenant>",
  room_number: "4 <West>",
  hostel_address: "12 <Road>, Main & Cross",
  hostel_pan_number: "<PAN>",
  month: "2024-02-01",
  amount: 7500.25,
  paid_on: "2024-02-12",
  status: "disputed",
};

test("rent invoices preserve paise, distinguish disputes and render property and tenant data as text", () => {
  const html = invoiceHtml(rent);
  assert.match(html, /₹7,500\.25/);
  assert.match(html, /Disputed/);
  assert.doesNotMatch(html, /Amount Paid|<Lodge>|<Tenant>|<West>|<Road>|<PAN>/);
  assert.match(html, /A &amp; B &lt;Lodge&gt;/);
  assert.match(html, /12 &lt;Road&gt;<br \/>Main &amp; Cross/);
  assert.match(html, /Lee &lt;Tenant&gt;/);
  assert.match(html, /Room 4 &lt;West&gt;/);
  assert.match(html, /&lt;PAN&gt;/);
});

test("a missing billing boundary falls back to the Indian billing month, not the browser time zone", () => {
  assert.equal(formatBillingPeriod(rent), "1 Feb 2024 – 29 Feb 2024");
  assert.equal(formatBillingPeriod({ ...rent, billing_start: "2024-02-11" }), "11 Feb 2024 – 29 Feb 2024");
  assert.equal(formatBillingPeriod({ ...rent, billing_end: "2024-03-07" }), "1 Feb 2024 – 7 Mar 2024");
});
