import type { ReactNode } from "react";
import Link from "next/link";
import {
  ArrowRight, ArrowUpRight, BedDouble, Building2, ChevronDown, House, MessageCircle, ReceiptText, Users, Utensils,
} from "lucide-react";
import { LandingNavbar } from "../layout/LandingNavbar";
import { MarketingBreadcrumb } from "../layout/MarketingBreadcrumb";
import { MarketingFooter } from "../layout/MarketingFooter";
import { Button } from "../ui/button";
import "./product-page.css";

export const productPages = {
  hostel: { path: "/hostel-management-software", label: "Hostel management software", icon: Building2 },
  coliving: { path: "/coliving-management-software", label: "Co-living management software", icon: House },
  rent: { path: "/features/rent-tracking", label: "Rent tracking", icon: ReceiptText },
  reminders: { path: "/features/whatsapp-rent-reminders", label: "WhatsApp rent reminders", icon: MessageCircle },
  tenants: { path: "/features/tenant-management", label: "Tenant management", icon: Users },
  rooms: { path: "/features/room-occupancy", label: "Room and bed occupancy", icon: BedDouble },
  mess: { path: "/features/food-mess-management", label: "Food/Mess management", icon: Utensils },
} as const;

type Topic = keyof typeof productPages;
type ProductPageProps = {
  page: (typeof productPages)[Topic];
  heading: ReactNode;
  intro: string;
  children: ReactNode;
  workflow: string;
  steps: [title: string, explanation: string][];
  questions: [question: string, answer: string][];
  related: Topic[];
  guideHref?: string;
};

export function ProductPage({ page, heading, intro, children, workflow, steps, questions, related, guideHref = "/help" }: ProductPageProps) {
  return (
    <div className="landing product-page min-h-dvh">
      <LandingNavbar activeHref={page.path} />
      <main>
        <div className="product-crumb">
          <MarketingBreadcrumb path={page.path} label={page.label} />
        </div>
        <section className="home-hero">
          <div className="home-copy">
            <h1>{heading}</h1>
            <p className="home-description">{intro}</p>
            <div className="home-actions">
              <Button asChild size="lg">
                <Link href="/register">Join as owner <ArrowRight aria-hidden="true" /></Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <Link href="/pricing">View pricing</Link>
              </Button>
            </div>
          </div>
          {children}
        </section>
        <section className="border-y bg-card">
          <div className="mx-auto max-w-7xl">
            <h2>{workflow}</h2>
            <ol className="business-grid product-steps">
              {steps.map(([title, explanation], index) => (
                <li key={title}>
                  <span aria-hidden="true">0{index + 1}</span>
                  <h3>{title}</h3>
                  <p>{explanation}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>
        <section>
          <div className="product-details mx-auto max-w-7xl">
            <div>
              <h2>Common questions</h2>
              {questions.map(([question, answer]) => (
                <details key={question}>
                  <summary>{question}<ChevronDown aria-hidden="true" /></summary>
                  <p>{answer}</p>
                </details>
              ))}
            </div>
            <nav aria-label="Related pages">
              <h3>Explore NestDesk</h3>
              {related.map((topic) => {
                const { path, label, icon: Icon } = productPages[topic];
                return (
                  <Link key={path} href={path}>
                    <Icon aria-hidden="true" />{label}<ArrowRight aria-hidden="true" />
                  </Link>
                );
              })}
              <Link href={guideHref}>Read the owner guide <ArrowUpRight aria-hidden="true" /></Link>
            </nav>
          </div>
        </section>
      </main>
      <MarketingFooter />
    </div>
  );
}
