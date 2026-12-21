import { z } from "zod";
import { isNigerianStateId } from "@/lib/constants/nigeria-states";
import { normalizeNigerianWhatsApp } from "@/lib/utils/whatsapp";
import { selfieSubmitSchema } from "@/lib/business/selfie-schema";

const shopFrontImageSchema = z.object({
  publicId: z.string().min(1),
  url: z.string().url(),
  alt: z.string().min(1),
});

/** Shape of the seller application form. Shared by the browser form and the API route. */
export const sellerApplicationSchema = z.object({
  businessName: z.string().trim().min(2, "Enter your business name.").max(120),
  businessAddress: z.string().trim().min(5, "Enter your business address.").max(300),
  phone: z
    .string()
    .trim()
    .refine((value) => normalizeNigerianWhatsApp(value) !== null, "Enter a valid Nigerian phone number, e.g. 08012345678."),
  state: z.string().refine(isNigerianStateId, "Choose the state your business is in."),
  whatsappNumber: z
    .string()
    .trim()
    .refine((value) => normalizeNigerianWhatsApp(value) !== null, "Enter a valid Nigerian WhatsApp number, e.g. 08012345678."),
  bankCode: z.string().trim().min(1, "Choose your bank."),
  bankName: z.string().trim().min(1).max(120),
  accountNumber: z
    .string()
    .trim()
    .regex(/^\d{10}$/, "Account number must be exactly 10 digits."),
  shopFrontImage: shopFrontImageSchema,
  selfie: selfieSubmitSchema,
  agreementAccepted: z.literal(true, {
    message: "Please read and tick that you agree to the Seller Agreement.",
  }),
});

export type SellerApplicationInput = z.infer<typeof sellerApplicationSchema>;

/** Fields a seller may edit on their own profile. Bank, state and approval are not editable here. */
export const sellerProfileSchema = sellerApplicationSchema
  .pick({
    businessName: true,
    businessAddress: true,
    phone: true,
    whatsappNumber: true,
  })
  .extend({ shopFrontImage: shopFrontImageSchema.optional() });

export type SellerProfileInput = z.infer<typeof sellerProfileSchema>;

/** A seller changes only the shop-front photo shown on the landing page. */
export const sellerShopPhotoSchema = z.object({ shopFrontImage: shopFrontImageSchema });
export type SellerShopPhotoInput = z.infer<typeof sellerShopPhotoSchema>;
