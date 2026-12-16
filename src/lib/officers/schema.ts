import { z } from "zod";
import { isNigerianStateId } from "@/lib/constants/nigeria-states";
import { normalizeNigerianWhatsApp } from "@/lib/utils/whatsapp";
import { selfieSubmitSchema } from "@/lib/business/selfie-schema";

/** Collection officer application. Shared by the browser form and the API route. */
export const officerApplicationSchema = z.object({
  name: z.string().trim().min(2, "Enter your full name.").max(120),
  whatsappNumber: z
    .string()
    .trim()
    .refine((value) => normalizeNigerianWhatsApp(value) !== null, "Enter a valid Nigerian WhatsApp number, e.g. 08012345678."),
  phone: z
    .string()
    .trim()
    .refine((value) => normalizeNigerianWhatsApp(value) !== null, "Enter a valid Nigerian phone number, e.g. 08012345678."),
  state: z.string().refine(isNigerianStateId, "Choose the state whose collection centre you will run."),
  selfie: selfieSubmitSchema,
  confirmed: z.literal(true, { message: "Please confirm your details are correct." }),
});

export type OfficerApplicationInput = z.infer<typeof officerApplicationSchema>;

/** Fields an officer may edit on their own profile. Their state and approval are set by the admin. */
export const officerProfileSchema = officerApplicationSchema.pick({ name: true, phone: true, whatsappNumber: true });

export type OfficerProfileInput = z.infer<typeof officerProfileSchema>;
