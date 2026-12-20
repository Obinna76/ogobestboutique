import { z } from "zod";
import { BODY_MAX, HEADLINE_MAX, SUBJECT_MAX, type PromotionInput } from "@/lib/promotions/types";

const httpsUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === "" || /^https:\/\/[^\s]+$/.test(v), "Links must start with https://");

const cloudinaryUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === "" || /^https:\/\/res\.cloudinary\.com\//.test(v), "Use an image uploaded through this page.");

export const promotionSchema = z
  .object({
    name: z.string().trim().min(1, "Give the promotion a name.").max(80),
    channel: z.enum(["email", "post_only"]).default("email"),
    subject: z.string().trim().max(SUBJECT_MAX),
    preheader: z.string().trim().max(150),
    headline: z.string().trim().min(1, "Write a headline.").max(HEADLINE_MAX),
    body: z.string().trim().max(BODY_MAX),
    heroImageUrl: cloudinaryUrl,
    ctaLabel: z.string().trim().max(40),
    ctaUrl: httpsUrl,
    banner: z.object({
      enabled: z.boolean(),
      text: z.string().trim().max(120),
      startsAt: z.string().nullable(),
      endsAt: z.string().nullable(),
    }),
  })
  .superRefine((value, ctx) => {
    if (value.channel === "email" && !value.subject) {
      ctx.addIssue({ code: "custom", path: ["subject"], message: "Write an email subject." });
    }
    if (value.channel === "post_only" && !value.body && !value.heroImageUrl) {
      ctx.addIssue({ code: "custom", path: ["body"], message: "A post needs a message or an image." });
    }
    if (value.ctaUrl && !value.ctaLabel) {
      ctx.addIssue({ code: "custom", path: ["ctaLabel"], message: "Add button text for the link." });
    }
    if (value.ctaLabel && !value.ctaUrl) {
      ctx.addIssue({ code: "custom", path: ["ctaUrl"], message: "Add a link for the button." });
    }
    if (value.channel === "email" && value.banner.enabled && !value.banner.text) {
      ctx.addIssue({ code: "custom", path: ["banner", "text"], message: "Write the banner text." });
    }
    if (value.banner.startsAt && value.banner.endsAt && Date.parse(value.banner.endsAt) <= Date.parse(value.banner.startsAt)) {
      ctx.addIssue({ code: "custom", path: ["banner", "endsAt"], message: "The end time must be after the start time." });
    }
  });

export function toPromotionInput(value: z.infer<typeof promotionSchema>): PromotionInput {
  return value;
}
