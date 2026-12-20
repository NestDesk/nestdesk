import { TenantExample } from "../../../components/marketing/ProductExamples";
import { ProductPage, productPages } from "../../../components/marketing/ProductPage";
import { publicPageMetadata } from "../../../lib/seo";

const page = productPages.tenants;
export const metadata = publicPageMetadata(
  page.path,
  "Tenant Management Software for PGs and Hostels",
  "Invite tenants by QR code, review KYC documents, assign rooms and track each stay from move-in to checkout. Built for PG and hostel owners in India.",
);

export default function TenantManagementPage() {
  return (
    <ProductPage
      page={page}
      heading={<>Tenant management <span>for PGs and hostels</span></>}
      intro="Give each resident a record of their own. Review move-in requests, check documents and find the right room, rent terms and payment history without searching old messages."
      workflow="How to onboard a new tenant"
      steps={[
        ["Invite them to the right property", "Send the PG’s registration link or let the tenant scan its QR code. Ask them to check the property name before submitting their details."],
        ["Review the application", "Check the tenant’s contact information and uploaded KYC documents. Resolve missing or inconsistent details directly with the applicant before approval."],
        ["Confirm room and rent", "Assign a room with space, enter the agreed rent and confirm when billing starts. Keep the move-in date separate if the resident has a rent-free settling-in period."],
      ]}
      questions={[
        ["Does a registration link guarantee a bed?", "No. The link lets a prospective tenant apply to a specific property. The owner reviews the application and assigns a room. A pending application is not an active occupant."],
        ["Does NestDesk verify a tenant’s identity for me?", "NestDesk lets you collect and review documents. The owner is responsible for checking them and completing any separate verification required locally."],
        ["What should I check when someone moves out?", "Check their last paid-through date, reconcile any pending rent and confirm the move-out date. Once their stay is marked as moved out, they no longer count as an active resident."],
      ]}
      related={["rooms", "rent", "coliving", "mess"]}
    >
      <TenantExample />
    </ProductPage>
  );
}
