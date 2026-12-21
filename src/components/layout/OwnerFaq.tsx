import Link from "next/link";
import { ArrowUpRight, Plus } from "lucide-react";
import { formatPlanAmount, getPlanAmountPaise } from "../../lib/subscriptions";
import { WELCOME_CREDIT_DAYS, WELCOME_CREDIT_PAISE } from "../../lib/welcome-credit";

const questions = [
  {
    question: "Can I use NestDesk for free?",
    answer: (
      <>Yes. Start with tenant profiles, KYC and rent receipts on the free plan.
        Check <Link href="/pricing">plans and pricing</Link> for current property and tenant
        limits, or to compare paid features such as occupancy and expense tracking.</>
    ),
  },
  {
    question: "How does the new owner welcome credit work?",
    answer: (
      <>New owners receive {formatPlanAmount(WELCOME_CREDIT_PAISE)} once per verified mobile number.
        Choose a monthly plan within {WELCOME_CREDIT_DAYS} days of verified signup and your first month
        costs ₹0 for Starter, {formatPlanAmount(getPlanAmountPaise("micro") - WELCOME_CREDIT_PAISE)} for Micro
        or {formatPlanAmount(getPlanAmountPaise("pro") - WELCOME_CREDIT_PAISE)} for Pro, before any other credit.
        Regular prices apply on renewal. Yearly and custom plans are excluded.{" "}
        <Link href="/help?role=owner&guide=welcome-credit">How to use your credit</Link>.</>
    ),
  },
  {
    question: "How do tenants join my PG?",
    answer: (
      <>Share your property’s invite link or QR code. Tenants submit their details for
        you to review. Once you approve a stay, you can assign a room and set the rent.
        See <Link href="/features/tenant-management">how tenant onboarding works</Link>.</>
    ),
  },
  {
    question: "Can I record cash and UPI payments?",
    answer: (
      <>Yes. When you receive rent, record the amount, date and payment method against
        the tenant. <Link href="/features/rent-tracking">Rent tracking</Link> shows what
        you’ve received and what’s still due.</>
    ),
  },
  {
    question: "Can I remind only tenants who still owe rent?",
    answer: (
      <>Yes. On a paid plan, review outstanding balances and select who should receive
        a <Link href="/features/whatsapp-rent-reminders">WhatsApp rent reminder</Link>.
        Record recent payments first so your list is up to date.</>
    ),
  },
  {
    question: "How do I find an available bed in a shared room?",
    answer: (
      <>Open <Link href="/features/room-occupancy">room occupancy</Link> on a paid plan
        and check the property and floor. A room with three tenants and four beds still
        shows one place available, even though the room isn’t empty.</>
    ),
  },
  {
    question: "Can I plan meals and track kitchen costs?",
    answer: (
      <>Yes. Every paid plan includes <Link href="/features/food-mess-management">Food/Mess</Link>.
        Share a weekly menu, see who plans to eat and check which ingredients need restocking.
        Record food bills and portions served to see your cost per meal.</>
    ),
  },
  {
    question: "Can I manage a hostel and a co-living property together?",
    answer: (
      <>Yes. Choose a plan that covers both properties and your total active tenants.
        You can keep <Link href="/hostel-management-software">hostel room allocations</Link> and{" "}
        <Link href="/coliving-management-software">co-living operations</Link> separate
        while using one owner account.</>
    ),
  },
];

export function OwnerFaq() {
  return (
    <section id="faq" aria-labelledby="owner-questions" className="border-t">
      <div className="mx-auto grid max-w-7xl gap-6 lg:grid-cols-[2fr_3fr] lg:gap-16">
        <div>
          <h2 id="owner-questions">Questions from PG and hostel owners</h2>
          <Link href="/help" className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
            Visit the help center <ArrowUpRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
        <div className="divide-y border-y">
          {questions.map(({ question, answer }) => (
            <details key={question} className="group">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 font-medium tracking-tight hover:text-primary [&::-webkit-details-marker]:hidden">
                {question}
                <Plus className="size-5 shrink-0 text-primary transition-transform group-open:rotate-45" aria-hidden="true" />
              </summary>
              <p className="max-w-prose pb-5 text-[.95rem] leading-relaxed text-muted-foreground [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-4">
                {answer}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
