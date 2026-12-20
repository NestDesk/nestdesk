import { MessExample } from "../../../components/marketing/ProductExamples";
import { ProductPage, productPages } from "../../../components/marketing/ProductPage";
import { publicPageMetadata } from "../../../lib/seo";

const page = productPages.mess;
export const metadata = publicPageMetadata(
  page.path,
  "Mess Management Software for PGs and Hostels in India",
  "Publish weekly menus, check tenant meal choices and track kitchen stock, vendor bills, unserved portions and cost per meal for each PG or hostel.",
);

export default function FoodMessManagementPage() {
  return (
    <ProductPage
      page={page}
      heading={<>Mess management <span>for PGs and hostels</span></>}
      intro="How many people are coming for lunch? Share a weekly menu, check who plans to eat and track your average cost per serving. Food/Mess is included in every paid plan."
      workflow="From the weekly menu to the last plate"
      steps={[
        ["Publish the menu", "Choose a property and add dishes and serving times for breakfast, lunch, snacks and dinner. Add the dining location and notes, then save a draft or publish it for active tenants."],
        ["Check who’s coming", "In the tenant portal, residents can mark each meal as Attending or Skipping for today and the next six days. Check how many people haven’t replied before deciding how much to cook."],
        ["Log portions after service", "Record what the kitchen actually prepared and served. If you made 33 lunches and served 31, you can factor those two unserved portions into next Monday’s plan."],
      ]}
      questions={[
        ["Does a tenant’s meal choice repeat every week?", "The menu repeats weekly, but each reply applies to one meal on one date. Skipping lunch this Monday won’t change next Monday’s lunch. Tenants can change or clear their replies in My meal plan."],
        ["How do I know what groceries to buy?", "Set a reorder level for each ingredient and record deliveries and usage. When stock runs low, open the shopping list, select the items you need, add quantities and copy the list to share with your supplier."],
        ["Where do I record vendor bills?", "Enter the vendor, bill number, amount and payment status under Food/Mess → Expenses. Updating kitchen stock doesn’t create a bill. Food bills stay separate from property Expenses, but both count in financial reports, so record each purchase only once."],
        ["How is cost per meal calculated?", "NestDesk divides the property’s paid and pending food expenses for the month so far by the number of portions recorded as served. For example, ₹18,000 for 600 servings works out to ₹30 per meal. Disputed bills and tenant replies don’t enter the calculation."],
      ]}
      related={["hostel", "coliving", "tenants"]}
      guideHref="/help?role=owner&topic=food-mess"
    >
      <MessExample />
    </ProductPage>
  );
}
