import type { CategoryInfo, TrackingStatus } from "@/types/store";

export const STORE_INFO = {
  name: "OgoBest Boutique",
  tagline: "Curated fashion, shoes, bags & accessories across Nigeria.",
  description:
    "OgoBest Boutique is a Unisex fashion boutique with its head office at Alaba Market, Lagos, and a branch at Ogbete Main Market, Enugu. Shop women's wear, men's wear, shoes, bags, and accessories online, with pickup or delivery to every state in Nigeria.",
  address: {
    street: "Alaba Market",
    city: "Lagos",
    postalCode: "",
    state: "Lagos",
    country: "Nigeria",
    full: "Alaba Market, Lagos State, Nigeria (head office)",
  },
  hours: {
    summary: "Monday – Saturday: 8:00 AM – 4:00 PM (Closed Sundays)",
    days: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
    opens: "08:00",
    closes: "16:00",
  },
  phoneDisplay: "+234 708 331 6507",
  phoneHref: "tel:+2347083316507",
  whatsappNumber: process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "2347083316507",
  highlights: [
    "Unisex business",
    "Wheelchair-friendly entrance",
    "In-store shopping, pickup & delivery",
  ],
} as const;

export const CATEGORIES: CategoryInfo[] = [
  {
    slug: "womens-wear",
    name: "Women's Wear",
    description: "Dresses, two-piece sets, tops, and tailored essentials.",
  },
  {
    slug: "mens-wear",
    name: "Men's Wear",
    description: "Shirts, polos, knitwear, and smart-casual pieces.",
  },
  {
    slug: "shoes",
    name: "Shoes",
    description: "Heels, loafers, sneakers, and everyday footwear.",
  },
  {
    slug: "bags",
    name: "Bags",
    description: "Structured totes, crossbody bags, and clutches.",
  },
  {
    slug: "accessories",
    name: "Accessories",
    description: "Sunglasses, belts, scarves, and statement pieces.",
  },
];

export const TRACKING_STAGE_LABELS: Record<TrackingStatus, string> = {
  order_placed: "Order Placed",
  payment_confirmed: "Payment Confirmed",
  packed: "Packed at Boutique",
  dispatched: "Dispatched",
  in_transit: "In Transit",
  out_for_delivery: "Out for Delivery",
  ready_for_pickup: "Ready for Pickup",
  delivered: "Delivered",
  picked_up: "Picked Up",
  cancelled: "Cancelled",
};
