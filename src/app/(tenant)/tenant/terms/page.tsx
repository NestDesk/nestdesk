"use client";

import Link from "next/link";
import { CalendarDays, ChevronRight, Phone } from "lucide-react";
import { BuildingMark } from "../../../../components/hostels/setup/BuildingMark";
import { AlertBanner } from "../../../../components/ui/alert-banner";
import { Card } from "../../../../components/ui/card";
import { formatDateInIndia } from "../../../../lib/date";
import { PROPERTY_TYPE_LABELS } from "../../../../lib/property-types";
import { TenantResource } from "../TenantResource";

type TermsData = {
  hostel_name: string;
  property_type: string | null;
  terms: {
    content: string;
    is_default: boolean;
    updated_at: string;
  } | null;
};

function PropertyTerms({ hostel_name, property_type, terms }: TermsData) {
  const content = terms?.content?.trim();
  const published = Boolean(content && !terms?.is_default);

  return (
    <Card className="mx-auto max-w-4xl overflow-hidden">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b p-5 sm:px-8">
        <div className="flex items-center gap-3">
          <BuildingMark floors={3} />
          <div>
            <h2 className="text-lg font-semibold tracking-tight">{hostel_name}</h2>
            {property_type && <p className="text-sm text-muted-foreground">{PROPERTY_TYPE_LABELS[property_type] ?? property_type}</p>}
          </div>
        </div>
        {published && terms?.updated_at && (
          <time className="flex items-center gap-1.5 text-xs text-muted-foreground" dateTime={terms.updated_at}>
            <CalendarDays className="size-4" /> Updated {formatDateInIndia(terms.updated_at)}
          </time>
        )}
      </header>
      <article className="p-5 sm:p-8">
        {!published && (
          <AlertBanner variant="warning" className="mb-0 text-sm leading-relaxed">
            {content ? "These are default terms, not custom rules from your property owner." : "Your property owner hasn’t published any terms yet."}
            {" "}Contact the owner for the official terms.
          </AlertBanner>
        )}
        {content && (
          <p className="whitespace-pre-wrap text-sm leading-7 [&:not(:first-child)]:mt-5">{content}</p>
        )}
      </article>
      <footer className="flex flex-wrap items-center justify-between gap-2 border-t px-5 py-3 text-sm sm:px-8">
        <span className="text-muted-foreground">Questions about your stay?</span>
        <Link className="overview-action" href="/tenant/support-staff"><Phone /> Support staff <ChevronRight /></Link>
      </footer>
    </Card>
  );
}

export default function TenantTermsPage() {
  return (
    <TenantResource<TermsData> resource="terms" label="property terms">
      {(data) => <PropertyTerms {...data} />}
    </TenantResource>
  );
}
