import { HostelExample } from "../../components/marketing/ProductExamples";
import { ProductPage, productPages } from "../../components/marketing/ProductPage";
import { publicPageMetadata } from "../../lib/seo";

const page = productPages.hostel;
export const metadata = publicPageMetadata(
  page.path,
  "Hostel Management Software for Owners in India",
  "Set up hostel rooms and beds, invite residents by QR code, track rent and handle repairs with NestDesk. See how to manage your hostel from move-in day.",
);

export default function HostelManagementPage() {
  return (
    <ProductPage
      page={page}
      heading={<>Hostel management software <span>for owners in India</span></>}
      intro="When a new resident arrives, see which beds are free, review their documents and record the agreed rent. Keep the rest of their stay in the same dashboard."
      workflow="From the first enquiry to move-in day"
      steps={[
        ["Map your hostel", "Add floors and room numbers, then set the bed count for each room. A single room and a four-sharing room can sit on the same floor."],
        ["Share a registration link", "Once the hostel is active, send its invite link or display the QR code at reception. Residents can submit their own details from their phones."],
        ["Confirm the stay", "Review the application, check the room still has space and assign the resident. Record the rent and billing start date before you log the first payment."],
      ]}
      questions={[
        ["Can I see beds in rooms that are already occupied?", "Yes. A room with three residents and four beds still has one space. Open Occupancy to see the room, its capacity and who already lives there."],
        ["How do residents report a broken fan or a plumbing issue?", "A resident can raise a maintenance request from their tenant dashboard. You can review the issue, add a comment and update the status as the repair progresses."],
        ["Can I notify everyone about a water shutdown?", "Publish a notice for the affected property. Residents can read the update in their tenant dashboards without you having to contact each room separately."],
      ]}
      related={["rooms", "tenants", "rent", "mess"]}
    >
      <HostelExample />
    </ProductPage>
  );
}
