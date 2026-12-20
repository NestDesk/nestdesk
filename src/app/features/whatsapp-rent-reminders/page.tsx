import { ReminderExample } from "../../../components/marketing/ProductExamples";
import { ProductPage, productPages } from "../../../components/marketing/ProductPage";
import { MAX_REMINDERS_PER_MONTH, REMINDER_COOLDOWN_HOURS } from "../../../lib/messaging/rent-reminder-details";
import { publicPageMetadata } from "../../../lib/seo";

const page = productPages.reminders;
export const metadata = publicPageMetadata(
  page.path,
  "WhatsApp Rent Reminders for PGs and Hostels",
  "Preview and send individual WhatsApp rent reminders with the tenant’s billing period, rent amount, due date and your property’s UPI details.",
);

export default function WhatsAppRentRemindersPage() {
  return (
    <ProductPage
      page={page}
      heading={<>WhatsApp rent reminders <span>for PG owners</span></>}
      intro="Follow up with each resident privately instead of posting rent details in a group chat. On a paid plan, you can preview the amount and billing dates before sending each reminder."
      workflow="What to check before you send"
      steps={[
        ["Update recent payments", "Record cash and UPI payments first. NestDesk checks the dates already covered when it works out the next rent period for each active tenant."],
        ["Choose who needs a reminder", "Filter by property and review overdue, due soon and upcoming cycles. Check that each tenant has a valid mobile number and that the billing period is correct."],
        ["Preview the message", "Check the tenant’s name, property, rent and due date. If you saved a UPI ID for the property, the message includes it. Otherwise, it asks the tenant to contact you."],
      ]}
      questions={[
        ["What amount appears in a reminder?", "Each message covers one monthly cycle at the agreed rent. It does not add older arrears to the amount. For a partial payment or an unusual billing period, review the ledger before sending."],
        ["How is the due date calculated?", "The message shows a due date seven days after the billing cycle starts. For example, a cycle starting on 5 May has a reminder due date of 12 May."],
        ["How often can I remind one tenant?", `You can send up to ${MAX_REMINDERS_PER_MONTH} reminders per tenant each month, at least ${REMINDER_COOLDOWN_HOURS} hours apart. The reminder list shows when a tenant has reached a limit or needs an updated phone number.`],
      ]}
      related={["rent", "tenants", "coliving"]}
    >
      <ReminderExample />
    </ProductPage>
  );
}
