import { OccupancyExample } from "../../../components/marketing/ProductExamples";
import { ProductPage, productPages } from "../../../components/marketing/ProductPage";
import { publicPageMetadata } from "../../../lib/seo";

const page = productPages.rooms;
export const metadata = publicPageMetadata(
  page.path,
  "Room and Bed Occupancy Tracker for PGs and Hostels",
  "Find vacant beds by property, floor and room. Check shared room capacity, current residents and maintenance status before confirming a hostel or PG move-in.",
);

export default function RoomOccupancyPage() {
  return (
    <ProductPage
      page={page}
      heading={<>Room and bed occupancy <span>for PGs and hostels</span></>}
      intro="Two friends want to move in together. Do you have two beds in the same room? Check the floor and room breakdown while they’re on the phone. Available on paid plans."
      workflow="How to find the right vacancy"
      steps={[
        ["Start with the property", "Compare occupied beds against total capacity. A hostel with 30 beds and 27 active occupants has three unoccupied spaces, but they may be on different floors."],
        ["Look inside each room", "Open the floor to check room capacity, assigned residents and maintenance status. For two people sharing, look for one usable room with at least two open beds."],
        ["Keep assignments current", "Once a resident moves in, confirm their room assignment. Record departures and room changes so the next enquiry starts with an accurate count."],
      ]}
      questions={[
        ["What’s the difference between a vacant and a partially occupied room?", "A vacant room has no active occupants. A two-sharing room with one resident is partially occupied: one bed is in use and one remains open."],
        ["How do I calculate bed occupancy?", "Divide occupied beds by total beds and multiply by 100. For example, 27 occupied beds out of 30 is 90% bed occupancy. This differs from counting rooms that have at least one resident."],
        ["Is an empty room always ready for move-in?", "No. Check for maintenance or inactive status before you offer it. A room can be empty while repairs are underway, even if the property has unoccupied beds."],
      ]}
      related={["tenants", "hostel", "coliving"]}
    >
      <OccupancyExample />
    </ProductPage>
  );
}
