import { z } from "zod";
import { normalizeNigerianWhatsApp } from "@/lib/utils/whatsapp";

const nigerianNumber = (label: string) =>
  z
    .string()
    .trim()
    .refine((value) => normalizeNigerianWhatsApp(value) !== null, `Enter a valid Nigerian ${label} number, e.g. 08012345678.`);

/** Step 1 of every registration: who you are and how to reach you. Shared by customers and all partner roles. */
export const aboutYouSchema = z.object({
  name: z.string().trim().min(2, "Enter your full name.").max(120),
  phone: nigerianNumber("phone"),
  whatsappNumber: nigerianNumber("WhatsApp"),
  email: z.string().trim().email("Enter a valid email address.").max(200),
});

export type AboutYouInput = z.infer<typeof aboutYouSchema>;

export const EMPTY_ABOUT_YOU: AboutYouInput = { name: "", phone: "", whatsappNumber: "", email: "" };

/** The first error for the whole About-you set, or null when it is valid. */
export function firstAboutYouError(values: AboutYouInput): string | null {
  const parsed = aboutYouSchema.safeParse(values);
  return parsed.success ? null : (parsed.error.issues[0]?.message ?? "Check your details.");
}

/**
 * The first error in one About-you step:
 * "identity" (name, phone), "reach" (phone, WhatsApp, email; seller and rider), or "contact" (WhatsApp, email).
 */
export function aboutYouPartError(values: AboutYouInput, part: "identity" | "reach" | "contact"): string | null {
  const schema =
    part === "identity"
      ? aboutYouSchema.pick({ name: true, phone: true })
      : part === "reach"
        ? aboutYouSchema.pick({ phone: true, whatsappNumber: true, email: true })
        : aboutYouSchema.pick({ whatsappNumber: true, email: true });
  const parsed = schema.safeParse(values);
  return parsed.success ? null : (parsed.error.issues[0]?.message ?? "Check your details.");
}
