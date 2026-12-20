import { ColivingExample } from "../../components/marketing/ProductExamples";
import { ProductPage, productPages } from "../../components/marketing/ProductPage";
import { publicPageMetadata } from "../../lib/seo";

const page = productPages.coliving;
export const metadata = publicPageMetadata(
  page.path,
  "Co-living Management Software for Operators in India",
  "Compare bed availability across co-living properties, track each resident’s rent and review expenses by location. Manage shared homes in India with NestDesk.",
);

export default function ColivingManagementPage() {
  return (
    <ProductPage
      page={page}
      heading={<>Co-living management software <span>for shared homes</span></>}
      intro="Compare vacancies across locations and see what each resident has paid. NestDesk helps co-living operators in India manage different rents, move-in dates and expenses under one account."
      workflow="A weekly review for every property"
      steps={[
        ["Match enquiries to a home", "Check available beds by property, then open the floor and room details. Two empty beds at one location might be in different rooms."],
        ["Check rent by resident", "Roommates can move in on different days. Review each person’s rent start date and paid-through date before following up about a balance."],
        ["Compare income and costs", "Record electricity, internet and repairs against the home that incurred them. Compare collected rent with paid expenses for the same period to see what remains."],
      ]}
      questions={[
        ["Can I manage two locations from one account?", "Yes. Choose a plan that covers both your property count and your total number of tenants. Give each location its own rooms and registration link so applications reach the right home."],
        ["Can two people sharing a room pay different rents?", "Yes. Each resident has their own agreed rent and payment history. Record a UPI transfer against the resident who paid, even if both tenants share one room number."],
        ["How do I keep updates relevant to each home?", "Choose the affected property when publishing a notice. For example, a lift repair at one building does not need to appear in another building’s tenant dashboard."],
      ]}
      related={["rooms", "rent", "tenants", "mess"]}
    >
      <ColivingExample />
    </ProductPage>
  );
}
