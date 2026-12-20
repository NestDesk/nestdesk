import { useState } from "react";
import {
  ArrowLeft, BedDouble, Clock3, DoorOpen, HandCoins, Layers3, PanelsTopLeft, ReceiptText, TrendingUp,
} from "lucide-react";
import { formatDateInIndia } from "../../lib/date";
import { EXPENSE_PAYMENT_MODE_LABEL, expenseGroups, type ExpenseRow } from "../../lib/expenses";
import type { OwnerPreview } from "../../lib/owner-preview";
import { getPlanConfig } from "../../lib/subscriptions";
import { ExpenseLedger, ExpenseMetrics, expenseSorts, type StatusFilter } from "../expenses/ExpenseLedger";
import { BuildingMark } from "../hostels/setup/BuildingMark";
import { PropertyOccupancyAccordion, type OccupancyProperty } from "../occupancy/PropertyOccupancyAccordion";
import { Metrics } from "../reports/ReportParts";
import { SubscriptionsUsageClient } from "../subscriptions/SubscriptionsUsageClient";
import { Card } from "../ui/card";
import { rupees } from "./OverviewMetrics";
import { PreviewMess } from "./PreviewMess";
import { PreviewPayments } from "./PreviewPayments";
import { PreviewTenants } from "./PreviewTenants";
import type { PreviewView } from "./ProductPreview";
import "../hostels/properties.css";
import "../../app/(dashboard)/expenses/expenses.css";
import "../../app/(dashboard)/reports/reports.css";
import "../../app/(dashboard)/subscriptions/subscriptions.css";

function PreviewProperties({ preview, occupancy }: { preview: OwnerPreview; occupancy: boolean }) {
  const [selected, setSelected] = useState<string | null>(null);
  const properties = preview.dashboard.overview.properties;
  if (occupancy || selected) {
    const plans = properties.filter((p) => !selected || p.id === selected).map((property): OccupancyProperty => ({
      ...property, city: "Sector " + property.id, state: null, isActive: true,
      vacantBeds: property.totalBeds - property.occupiedBeds,
      floors: [{
        id: property.id, name: "First floor",
        rooms: preview.roomsByHostel[property.id].map((room) => ({
          id: room.id, roomNumber: room.room_number, capacity: room.capacity,
          status: room.status, rentAmount: null,
          occupiedCount: room.occupancy, availableCount: room.capacity - room.occupancy,
          assignedTenants: preview.tenants.filter((tenant) => tenant.room_id === room.id),
        })),
      }],
    }));
    return (
      <div className="preview-occupancy space-y-3">
        {selected && (
          <button className="overview-link text-sm" onClick={() => setSelected(null)}>
            <ArrowLeft /> My Properties
          </button>
        )}
        <PropertyOccupancyAccordion properties={plans} />
      </div>
    );
  }
  return (
    <div className="property-directory">
      {properties.map((p) => (
        <Card key={p.id} className="property-card rounded-xl">
          <div className="property-identity">
            <BuildingMark floors={1} />
            <div>
              <div className="property-title">
                <h2>{p.name}</h2>
                <span className="property-state" data-active="true">Active</span>
              </div>
              <p>Hostel · Sector {p.id}</p>
            </div>
          </div>
          <dl className="property-counts">
            <div><dt><Layers3 />Floors</dt><dd>1</dd></div>
            <div><dt><DoorOpen />Rooms</dt><dd>{p.totalRooms}</dd></div>
            <div><dt><BedDouble />Beds</dt><dd>{p.totalBeds}</dd></div>
          </dl>
          <div className="property-actions">
            <button type="button" onClick={() => setSelected(p.id)}><PanelsTopLeft /> Floor plan</button>
          </div>
        </Card>
      ))}
    </div>
  );
}

function PreviewExpenses({ preview }: { preview: OwnerPreview }) {
  const [status, setStatus] = useState<StatusFilter>("all");
  const [detail, setDetail] = useState<ExpenseRow | null>(null);
  const rows = preview.expenses.filter((row) =>
    expenseGroups.property.all.includes(row.category) && (status === "all" || row.status === status),
  );
  return (
    <div className="expenses-workspace space-y-3 text-sm">
      <p className="font-medium">Property bills · {preview.dashboard.period}</p>
      <ExpenseMetrics totals={preview.propertyExpenseTotals} status={status} onChange={(next) => {
        setStatus(next);
        setDetail(null);
      }} />
      {detail ? (
        <div className="expense-sheet space-y-2 p-3">
          <button className="overview-link text-primary" onClick={() => setDetail(null)}><ArrowLeft /> Expenses</button>
          <strong className="block">{detail.title} · {rupees(detail.amount)}</strong>
          <p>{detail.hostel_name} · {formatDateInIndia(detail.expense_date)}</p>
          <p>Paid {detail.payment_mode && "by " + EXPENSE_PAYMENT_MODE_LABEL[detail.payment_mode]}</p>
        </div>
      ) : rows.length ? (
        <ExpenseLedger rows={rows} recurring={false} sort={expenseSorts[0]} onOpen={setDetail} />
      ) : (
        <p role="status" className="p-4 text-center text-muted-foreground">No {status} expenses</p>
      )}
    </div>
  );
}

export default function PreviewScreens({ active, preview }: {
  active: Exclude<PreviewView, "Dashboard">;
  preview: OwnerPreview;
}) {
  const { dashboard, tenants, roomsByHostel, ledger, payments, expenses, duesToday } = preview;
  switch (active) {
    case "Tenants":
      return <PreviewTenants tenants={tenants} roomsByHostel={roomsByHostel} />;
    case "Payments":
      return <PreviewPayments ledger={ledger} payments={payments} period={dashboard.period} />;
    case "My Properties":
    case "Occupancy":
      return <PreviewProperties preview={preview} occupancy={active === "Occupancy"} />;
    case "Expenses":
      return <PreviewExpenses preview={preview} />;
    case "Food/Mess":
      return <PreviewMess mess={preview.mess} />;
    case "Reports":
      return (
        <div className="owner-reports">
          <header>
            <div className="report-heading">
              <h2>Portfolio overview</h2>
              <p>{dashboard.period} · All properties</p>
            </div>
          </header>
          <Metrics items={[
            { title: "Rent collected", icon: HandCoins, value: rupees(dashboard.received), detail: payments.length + " payments" },
            { title: "Paid expenses", icon: ReceiptText, color: "orange", value: rupees(dashboard.expenses), detail: expenses.length + " expenses" },
            { title: "Net cash flow", icon: TrendingUp, color: "blue", value: rupees(dashboard.received - dashboard.expenses), detail: "Rent less expenses" },
            { title: "Rent dues today", icon: Clock3, color: "violet", value: rupees(duesToday), detail: "Prorated through today" },
          ]} />
        </div>
      );
    case "Subscriptions & Usage": {
      const plan = getPlanConfig(dashboard.currentPlan);
      return (
        <div className="subscription-hub">
          <SubscriptionsUsageClient
            currentPlanDisplayName={plan.name} displayExpiresOn={dashboard.expiresOn}
            maxProperties={plan.maxProperties} maxTenants={plan.maxTenants}
            propertyCount={dashboard.overview.properties.length} tenantCount={dashboard.overview.tenants.active}
            unusedCreditPaise={0} gracePeriod={false} downgradeNote={null} showBillingHistory={false}
          />
        </div>
      );
    }
  }
}
