import { z } from "zod";
import { isNigerianStateId } from "@/lib/constants/nigeria-states";

export const checkoutFormSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, "Please enter your full name"),
    phone: z
      .string()
      .trim()
      .min(7, "Please enter a valid phone or WhatsApp number"),
    email: z
      .string()
      .trim()
      .email("Please enter a valid email address")
      .optional()
      .or(z.literal("")),
    fulfillmentType: z.enum(["delivery", "pickup"]),
    deliveryState: z.string().trim().optional().or(z.literal("")),
    deliveryAddress: z.string().trim().optional().or(z.literal("")),
    deliveryNote: z.string().trim().optional().or(z.literal("")),
    paymentMethod: z.enum(["paystack", "bank_transfer", "pay_on_pickup", "pay_on_delivery"]),
  })
  .superRefine((data, ctx) => {
    if (data.fulfillmentType === "delivery") {
      if (!data.deliveryState || !isNigerianStateId(data.deliveryState)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["deliveryState"],
          message: "Choose the state you are delivering to.",
        });
      }
      if (!data.deliveryAddress || data.deliveryAddress.trim().length < 6) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["deliveryAddress"],
          message: "Please enter your delivery street address and landmark",
        });
      }
      if (data.paymentMethod === "pay_on_pickup") {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["paymentMethod"],
          message: "Pay on Pickup is only available for In-Store Pickup",
        });
      }
    }

    if (data.fulfillmentType === "pickup" && data.paymentMethod === "pay_on_delivery") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["paymentMethod"],
        message: "Pay on Delivery is only available for delivery orders",
      });
    }

    if (data.paymentMethod === "paystack" && (!data.email || !data.email.trim())) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["email"],
        message: "Email is required to send your Paystack receipt",
      });
    }
  });

export type CheckoutFormValues = z.infer<typeof checkoutFormSchema>;
