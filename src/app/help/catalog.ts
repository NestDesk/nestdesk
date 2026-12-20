import { ownerTopics } from "./owner-guides";
import { tenantTopics } from "./tenant-guides";

export type Role = "owner" | "tenant";

export const catalog = {
  owner: {
    topics: ownerTopics,
    shortcuts: [
      ["Invite tenants", "invite-tenants"],
      ["Record rent", "record-payment"],
      ["Reset password", "reset-password"],
    ],
    questions: [
      {
        question: "Why can’t I activate my property?",
        answer: "Check that your phone is verified in My Profile. Then open My Properties and finish the floor plan. You need at least one floor and one room before you can activate the property.",
        guide: "set-up-rooms",
      },
      {
        question: "Where do I find a tenant who just registered?",
        answer: "Tenants opens on the Active list. In Filters & sort, change Tenant status to Pending. Use Review to check what’s missing before you assign a room.",
        guide: "approve-tenant",
      },
      {
        question: "Why isn’t a payment showing in History?",
        answer: "History uses the date you received the money, not the month it covers. Set Payment date to All dates and search by tenant or receipt number before adding another payment.",
        guide: "find-invoice",
      },
      {
        question: "Why is a page asking me to upgrade?",
        answer: "Free accounts can manage properties, tenants and payments. Occupancy, Rent Reminders, Expenses, Reports, Food/Mess, Notices and Maintenance require a paid plan. Check Subscriptions & Usage for your current plan and limits.",
        guide: "check-plan-limits",
      },
    ],
  },
  tenant: {
    topics: tenantTopics,
    shortcuts: [
      ["Join a property", "join-property"],
      ["Rent receipt", "download-receipt"],
      ["Report an issue", "report-issue"],
    ],
    questions: [
      {
        question: "Where do I get my property code?",
        answer: "Ask the property owner for the code shown under Invite tenants. You can also use their invite link or scan their QR code instead of typing the code.",
        guide: "join-property",
      },
      {
        question: "Why am I still pending with a 100% complete profile?",
        answer: "A complete profile lets the owner approve your stay. It doesn’t automatically assign a room. Ask the property owner to review your registration in their Pending list.",
        guide: "check-approval",
      },
      {
        question: "Why does registration say my details are already in use?",
        answer: "Your email, phone number or ID may already be linked to an account. Try signing in with your original email or resetting your password. If you still can’t find your stay, contact support. Never email passwords, verification codes or ID scans.",
        guide: "tenant-sign-in",
      },
      {
        question: "I’ve paid rent. Why does my balance still show it as due?",
        answer: "Payments shows what your owner has recorded. Check your history for the amount and payment date. If the entry is missing or disputed, share the transaction reference with your owner so they can check it.",
        guide: "missing-payment",
      },
      {
        question: "Who can help with an urgent repair?",
        answer: "Open Support Staff to call the right person at your property. If there’s no number listed, contact your owner directly rather than waiting for a reply to a maintenance request.",
        guide: "contact-staff",
      },
    ],
  },
};

const roles: Role[] = ["owner", "tenant"];
const stopWords = new Set(
  "a an the to my how do i can cant is for where in on of and what why does with your if it new want make please not".split(" "),
);

function words(text: string) {
  return text.toLowerCase()
    .replace(/[’']/g, "")
    .replace(/\bset up\b/g, "setup")
    .split(/[^a-z0-9]+/)
    .filter(word => word && !stopWords.has(word))
    .map(word => word.replace(/ies$/, "y").replace(/^([a-z]{2,}[^s])s$/, "$1"));
}

const entries = roles.flatMap(role => {
  const { questions, topics } = catalog[role];
  return topics.flatMap(topic => topic.guides.map(guide => {
    const question = questions.find(item => item.guide === guide.id);
    return {
      role, topic, guide,
      title: words(guide.title),
      tags: words([guide.keywords, question?.question].join(" ")),
      body: words([topic.title, ...guide.steps, guide.tip, question?.answer].join(" ")),
    };
  }));
});

// Search both portals: a tenant arriving from the public homepage may still
// have the owner tab selected. Prefer titles over incidental mentions in steps.
export function searchGuides(query: string, preferredRole: Role) {
  const terms = words(query);
  if (!terms.length) return [];

  return entries.flatMap(entry => {
    if (entry.guide.id === "reset-password" && entry.role !== preferredRole) return [];
    let score = entry.role === preferredRole ? 1 : 0;
    for (const term of terms) {
      if (entry.title.includes(term)) score += 10;
      else if (entry.tags.includes(term)) score += 6;
      else if (entry.title.some(word => word.startsWith(term))) score += 4;
      else if (entry.tags.some(word => word.startsWith(term))) score += 3;
      else if (entry.body.some(word => word.startsWith(term))) score += 2;
      else return [];
    }
    const { role, topic, guide } = entry;
    return [{ role, topic, guide, score }];
  }).sort((a, b) => b.score - a.score);
}
