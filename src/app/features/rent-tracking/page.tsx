import { RentExample } from "../../../components/marketing/ProductExamples";
import { ProductPage, productPages } from "../../../components/marketing/ProductPage";
import { publicPageMetadata } from "../../../lib/seo";

const page = productPages.rent;
export const metadata = publicPageMetadata(
  page.path,
  "Rent Tracking Software for PGs and Hostels",
  "Record UPI and cash payments in a tenant rent ledger. Check monthly collections, billing periods, receipts and pending rent for your PG or hostel in India.",
);

export default function RentTrackingPage() {
  return (
    <ProductPage
      page={page}
      heading={<>Rent tracking software <span>for PGs and hostels</span></>}
      intro="See who paid, how much you collected and which dates each payment covers. Keep UPI transfers and cash receipts together in a rent ledger you can search by tenant or room."
      workflow="How to reconcile a rent payment"
      steps={[
        ["Find the right tenant", "Look up the resident by name or room number. If two people share a room, check the name against the payer before you enter the amount."],
        ["Record what the payment covers", "Choose the payment method and record the amount, payment date and billing period. A transfer received on 3 June might cover a stay from 15 May to 14 June."],
        ["Check the ledger", "Review monthly collections and open the payment history for a receipt. Check the paid-through date before asking a resident to pay again."],
      ]}
      questions={[
        ["Does NestDesk automatically detect a UPI transfer?", "Record a UPI payment after you confirm it in your bank or UPI app. The rent ledger reflects the payments you record. You can also log cash and bank transfers."],
        ["Why can monthly pending rent differ from rent due today?", "The monthly ledger compares agreed rent with amounts recorded in that month. A tenant’s rent status uses the billing dates covered through today. An advance payment made last month can explain the difference."],
        ["How can I find an old payment?", "Open payment history, choose the relevant period and search by tenant, room or receipt number. Check the method and billing dates to distinguish two payments for the same amount."],
      ]}
      related={["reminders", "tenants", "hostel"]}
    >
      <RentExample />
    </ProductPage>
  );
}
