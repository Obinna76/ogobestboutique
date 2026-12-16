import { z } from "zod";
import { isNigerianStateId } from "@/lib/constants/nigeria-states";
import { normalizeNigerianWhatsApp } from "@/lib/utils/whatsapp";
import { selfieSubmitSchema } from "@/lib/business/selfie-schema";

export const RIDER_VEHICLES = ["bike", "car", "van", "bus"] as const;

/** Rider application form. Shared by the browser form and the API route. */
export const riderApplicationSchema = z.object({
  name: z.string().trim().min(2, "Enter your full name.").max(120),
  whatsappNumber: z
    .string()
    .trim()
    .refine((value) => normalizeNigerianWhatsApp(value) !== null, "Enter a valid Nigerian WhatsApp number, e.g. 08012345678."),
  phone: z
    .string()
    .trim()
    .refine((value) => normalizeNigerianWhatsApp(value) !== null, "Enter a valid Nigerian phone number, e.g. 08012345678."),
  state: z.string().refine(isNigerianStateId, "Choose the state you ride in."),
  vehicleType: z.enum(RIDER_VEHICLES, { message: "Choose your vehicle type." }),
  plateNumber: z.string().trim().max(30).optional().or(z.literal("")),
  selfie: selfieSubmitSchema,
  confirmed: z.literal(true, { message: "Please confirm your details are correct." }),
});

export type RiderApplicationInput = z.infer<typeof riderApplicationSchema>;

/** Fields a rider may edit on their own profile. Their state and approval are not editable here. */
export const riderProfileSchema = riderApplicationSchema.pick({
  name: true,
  phone: true,
  whatsappNumber: true,
  vehicleType: true,
  plateNumber: true,
});

export type RiderProfileInput = z.infer<typeof riderProfileSchema>;
