import { z } from "zod";

const phoneError = "Enter a valid 10-digit mobile number.";

export const demoRequestSchema = z.object({
  contactName: z.string({ error: "Enter your name." }).trim()
    .min(1, "Enter your name.")
    .min(2, "Your name must be at least 2 characters.")
    .max(100, "Your name must be 100 characters or fewer."),
  contactEmail: z.string({ error: "Enter your email address." }).trim()
    .min(1, "Enter your email address.")
    .max(254, "Your email address must be 254 characters or fewer.")
    .email("Enter a valid email address, like you@example.com."),
  contactPhone: z.string({ error: "Enter your mobile number." }).trim()
    .min(1, "Enter your mobile number.")
    .max(32, phoneError)
    .regex(/^(?:\+91[\s()-]*)?[0-9\s()-]+$/, phoneError)
    .transform((value) => value.replace(/[\s()-]/g, "").replace(/^\+91/, ""))
    .pipe(z.string().regex(/^\d{10}$/, phoneError)),
  propertyName: z.string().trim().max(120, "Use 120 characters or fewer.").optional(),
});

export const demoRequestFields = ["contactName", "contactEmail", "contactPhone", "propertyName"] as const;
export type DemoRequestField = (typeof demoRequestFields)[number];
export type DemoRequestFieldErrors = Partial<Record<DemoRequestField, string>>;

export function getDemoRequestFieldErrors(error: z.ZodError): DemoRequestFieldErrors {
  const errors: DemoRequestFieldErrors = {};
  for (const issue of error.issues) {
    const field = issue.path[0];
    if (typeof field === "string" && demoRequestFields.includes(field as DemoRequestField)) {
      const key = field as DemoRequestField;
      errors[key] ??= issue.message;
    }
  }
  return errors;
}
