"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowDownLeft, ArrowUpRight, BedDouble, IdCard, Megaphone, ReceiptText, Utensils, Wallet, Wrench,
} from "lucide-react";
import { accumulateExpenses, emptyExpenseTotals } from "../../lib/expenses";
import type { OwnerPreview } from "../../lib/owner-preview";
import { selectLedger } from "../payments/PaymentsLedger";
import { Indicator, Metric } from "../ui/motion";
import { rupees } from "./OverviewMetrics";

const workflows = [
  {
    icon: IdCard,
    title: "Simplify move-ins",
    detail: <>Review KYC documents, approve the stay and assign a room in <Link href="/features/tenant-management">tenant management</Link>.</>,
  },
  {
    icon: Megaphone,
    title: "Share updates once",
    detail: "Publish a property notice instead of messaging tenants one by one.",
  },
  {
    icon: Wrench,
    title: "Keep repairs on track",
    detail: "See which requests are still open and keep tenants updated as work progresses.",
  },
];

export function BusinessValueSection({ preview }: { preview: OwnerPreview }) {
  const [selected, setSelected] = useState("all");
  const { dashboard, ledger, roomsByHostel, expenses } = preview;
  const properties = dashboard.overview.properties;
  const inScope = (id: string) => selected === "all" || selected === id;
  const scopedLedger = ledger.filter((row) => inScope(row.hostel_id));
  const { totals } = selectLedger(scopedLedger, "", "all", "room");
  const balances = scopedLedger.filter((row) => (row.pending ?? 0) > 0);
  const paid = accumulateExpenses(emptyExpenseTotals(), expenses.filter((row) => inScope(row.hostel_id))).paid.amount;
  const netCashFlow = totals.received - paid;
  const rooms = properties.filter((property) => inScope(property.id)).flatMap((p) => roomsByHostel[p.id]);
  const beds = rooms.flatMap(({ capacity, occupancy }) =>
    Array.from({ length: capacity }, (_, index) => index < occupancy),
  );
  const openRooms = rooms.filter((room) => room.occupancy < room.capacity);
  const available = beds.filter((occupied) => !occupied).length;
  const lunch = preview.mess.filter((kitchen) => inScope(kitchen.hostelId)).map(({ responses }) => responses.Lunch);
  const attending = lunch.reduce((total, meal) => total + meal.attending, 0);
  const skipping = lunch.reduce((total, meal) => total + meal.skipping, 0);
  const unanswered = lunch.reduce((total, meal) => total + meal.unanswered, 0);

  return (
    <section id="features" aria-labelledby="business-heading">
      <div className="mx-auto max-w-7xl">
        <div className="business-heading">
          <div>
            <p>Daily operations</p>
            <h2 id="business-heading">Know what needs your attention</h2>
          </div>
          <div className="business-example">
            <span>Sample data · {dashboard.period}</span>
            <div className="business-filter" role="group" aria-label="View sample figures by property">
              {[{ id: "all", name: "All properties" }, ...properties].map(({ id, name }) => (
                <button key={id} type="button" aria-pressed={selected === id} onClick={() => setSelected(id)}>
                  {selected === id && <Indicator id="business-property" className="business-indicator" />}
                  {name}
                </button>
              ))}
            </div>
          </div>
        </div>

        <p role="status" className="sr-only">
          {rupees(totals.pending)} left to collect, {available} of {beds.length} beds available,
          net cash flow {rupees(netCashFlow)}, {attending} attending lunch, {skipping} skipping, {unanswered} unanswered.
        </p>
        <div className="business-grid business-examples">
          <article>
            <div className="business-figure rent-figure">
              <div className="figure-label"><ReceiptText aria-hidden="true" /> Rent left to collect</div>
              <strong><Metric value={rupees(totals.pending)} /></strong>
              <dl className="figure-lines">
                {balances.map((tenant) => (
                  <div key={tenant.id}>
                    <dt>{tenant.full_name} <span>· Room {tenant.room_number}</span></dt>
                    <dd>{rupees(tenant.pending ?? 0)}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <h3>Follow up on rent</h3>
            <p>Check balances and send <Link href="/features/whatsapp-rent-reminders">WhatsApp reminders</Link> only to tenants who still owe rent.</p>
          </article>

          <article>
            <div className="business-figure bed-figure">
              <div className="figure-label"><BedDouble aria-hidden="true" /> Available beds</div>
              <strong><Metric value={available} /> <small>of {beds.length}</small></strong>
              <div className="bed-map" aria-hidden="true">
                {beds.map((occupied, index) => <span key={index} data-occupied={occupied} />)}
              </div>
              <div className="open-rooms">
                {openRooms.length === 1 ? "Room" : "Rooms"} with space:{" "}
                <b>{openRooms.map((room) => room.room_number).join(", ")}</b>
              </div>
            </div>
            <h3>Find a vacant bed</h3>
            <p>Check <Link href="/features/room-occupancy">room occupancy</Link> by floor while a prospective tenant is on the phone.</p>
          </article>

          <article>
            <div className="business-figure cash-figure">
              <div className="figure-label"><Wallet aria-hidden="true" /> Net cash flow</div>
              <strong><Metric value={rupees(netCashFlow)} /></strong>
              <dl className="figure-lines">
                <div>
                  <dt><ArrowDownLeft aria-hidden="true" /> Rent collected</dt>
                  <dd>{rupees(totals.received)}</dd>
                </div>
                <div>
                  <dt><ArrowUpRight aria-hidden="true" /> Paid expenses</dt>
                  <dd>−{rupees(paid)}</dd>
                </div>
              </dl>
            </div>
            <h3>See what’s left after bills</h3>
            <p>Compare <Link href="/features/rent-tracking">rent collected</Link> with paid property and food bills before budgeting for repairs.</p>
          </article>

          <article>
            <div className="business-figure meal-figure">
              <div className="figure-label"><Utensils aria-hidden="true" /> Today’s lunch</div>
              <strong><Metric value={attending} /> <small>attending</small></strong>
              <dl className="figure-lines">
                <div><dt>Skipping</dt><dd>{skipping}</dd></div>
                <div><dt>No response yet</dt><dd>{unanswered}</dd></div>
              </dl>
            </div>
            <h3>Plan how much to cook</h3>
            <p>Share the weekly menu in <Link href="/features/food-mess-management">Food/Mess</Link> and check tenant responses before preparing meals.</p>
          </article>
        </div>

        <ul className="business-grid business-workflows">
          {workflows.map(({ icon: Icon, title, detail }) => (
            <li key={title}>
              <Icon aria-hidden="true" />
              <div>
                <h3>{title}</h3>
                <p>{detail}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
