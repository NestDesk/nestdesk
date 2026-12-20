import Link from "next/link";
import { Globe, Mail, MapPin, Phone } from "lucide-react";
import { LegalPolicyLauncher } from "../legal/LegalPolicyLauncher";
import { NavbarLogo } from "./Navbar";

const groups = [
  {
    label: "Solutions",
    links: [
      ["/", "PG management"],
      ["/hostel-management-software", "Hostel management"],
      ["/coliving-management-software", "Co-living management"],
      ["/pricing", "Plans & pricing"],
      ["/help", "Help center"],
    ],
  },
  {
    label: "Features",
    links: [
      ["/features/rent-tracking", "Rent tracking"],
      ["/features/whatsapp-rent-reminders", "WhatsApp rent reminders"],
      ["/features/tenant-management", "Tenant management"],
      ["/features/room-occupancy", "Room occupancy"],
      ["/features/food-mess-management", "Food/Mess management"],
    ],
  },
];

export function MarketingFooter() {
  return (
    <footer className="border-t bg-card text-sm text-muted-foreground">
      <div className="mx-auto max-w-[77rem] px-[var(--gutter)] pb-8 pt-12">
        <div className="grid grid-cols-2 gap-x-5 gap-y-9 lg:grid-cols-[1.55fr_1fr_1.12fr_.7fr]">
          <div className="col-span-2 max-w-sm lg:col-span-1">
            <NavbarLogo />
            <address className="mt-5 space-y-2 not-italic [&>*]:flex [&>*]:items-start [&>*]:gap-2 [&_svg]:mt-0.5 [&_svg]:size-4 [&_svg]:shrink-0">
              <a className="w-fit hover:text-primary" href="mailto:support@nestdesk.in">
                <Mail aria-hidden="true" /> support@nestdesk.in
              </a>
              <a className="w-fit hover:text-primary" href="tel:+917081335246">
                <Phone aria-hidden="true" /> +91 70813 35246
              </a>
              <p className="max-w-xs">
                <MapPin aria-hidden="true" /> 3/45 Vikrant Khand, Gomtinagar, Lucknow, Uttar Pradesh, India
              </p>
            </address>
          </div>
          {groups.map(({ label, links }) => (
            <nav key={label} aria-label={label}>
              <p className="mb-4 font-semibold text-foreground">{label}</p>
              <ul className="space-y-3">
                {links.map(([href, text]) => (
                  <li key={href}>
                    <Link href={href} prefetch={false} className="hover:text-primary hover:underline">{text}</Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
          <nav aria-label="Legal" className="col-span-2 lg:col-span-1">
            <p className="mb-4 font-semibold text-foreground">Legal</p>
            <LegalPolicyLauncher />
          </nav>
        </div>
        <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t pt-6 text-xs">
          <span>&copy; {new Date().getFullYear()} NestDesk. All rights reserved.</span>
          <span>Data stored in India &middot; Supabase (Mumbai region)</span>
          <span className="flex items-center gap-1.5"><Globe className="size-3.5" aria-hidden="true" /> Made in India</span>
        </div>
      </div>
    </footer>
  );
}
