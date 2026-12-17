import { Home, MapPin } from "lucide-react";
import { PROPERTY_TYPE_LABELS } from "../../lib/property-types";

export type PropertyBannerHostel = {
  id: string;
  name: string;
  property_type: string;
  address: string;
  city: string;
  state: string;
};

/** Compact hostel/property info card shown on tenant registration and join flows. */
export function PropertyBanner({ hostel }: { hostel: PropertyBannerHostel }) {
  const address = [hostel.address, hostel.city, hostel.state]
    .filter(Boolean)
    .join(", ");

  return (
    <div className="flex items-start gap-3 rounded-xl border border-border bg-popover/80 p-3">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/20 text-primary">
        <Home className="h-4 w-4" />
      </div>
      <div className="min-w-0">
        <p className="text-sm font-medium text-foreground leading-snug">
          {hostel.name}
        </p>
        <p className="text-xs text-muted-foreground">
          {PROPERTY_TYPE_LABELS[hostel.property_type] ?? hostel.property_type}
        </p>
        <p className="mt-0.5 flex items-start gap-1 text-xs text-muted-foreground/70">
          <MapPin className="mt-0.5 h-3 w-3 shrink-0" />
          <span className="break-words">{address}</span>
        </p>
      </div>
    </div>
  );
}
