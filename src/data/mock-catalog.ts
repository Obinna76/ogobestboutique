import type { Product } from "@/types/store";
import { nairaToKobo } from "@/lib/utils/currency";

/**
 * Temporary typed catalog used during UI-first phases (Phases 1–4)
 * before Firestore is connected in Phase 5.
 */
export const MOCK_PRODUCTS: Product[] = [
  {
    id: "prod-womens-linen-set",
    slug: "tailored-linen-two-piece-set",
    name: "Tailored Linen Two-Piece Set",
    description:
      "Breathable tailored shirt and wide-leg trouser set crafted for effortless everyday wear in warm weather.",
    category: "womens-wear",
    priceKobo: nairaToKobo(38500),
    compareAtPriceKobo: nairaToKobo(44000),
    images: [
      {
        publicId: "mock/womens-linen-oat",
        url: "/images/prod-womens-set.svg",
        alt: "Tailored Linen Two-Piece Set in Oat",
      },
      {
        publicId: "mock/womens-linen-detail",
        url: "/images/cat-womens.jpg",
        alt: "Tailored Linen fabric fold detail",
      },
    ],
    variants: [
      { sku: "WLS-OAT-S", size: "S", color: "Oat", colorHex: "#DDD4C6", stock: 4, imageIndex: 0 },
      { sku: "WLS-OAT-M", size: "M", color: "Oat", colorHex: "#DDD4C6", stock: 6, imageIndex: 0 },
      { sku: "WLS-OAT-L", size: "L", color: "Oat", colorHex: "#DDD4C6", stock: 3, imageIndex: 0 },
      { sku: "WLS-BLK-M", size: "M", color: "Charcoal", colorHex: "#1F1F1F", stock: 5, imageIndex: 1 },
      { sku: "WLS-BLK-L", size: "L", color: "Charcoal", colorHex: "#1F1F1F", stock: 0, imageIndex: 1 },
    ],
    featured: true,
    isNewArrival: true,
    isPublished: true,
    tags: ["two-piece", "linen", "womens"],
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
  },
  {
    id: "prod-mens-utility-overshirt",
    slug: "structured-utility-overshirt",
    name: "Structured Utility Overshirt",
    description:
      "Heavyweight cotton twill overshirt with twin chest pockets and clean matte buttons for smart-casual layering.",
    category: "mens-wear",
    priceKobo: nairaToKobo(32000),
    images: [
      {
        publicId: "mock/mens-overshirt-black",
        url: "/images/catalog/prod-mens-overshirt-1200.jpg",
        alt: "Structured Utility Overshirt in Jet Black",
      },
      {
        publicId: "mock/mens-overshirt-rack",
        url: "/images/cat-mens.jpg",
        alt: "Utility Overshirt colorway rack",
      },
    ],
    variants: [
      { sku: "MUO-BLK-M", size: "M", color: "Jet Black", colorHex: "#141414", stock: 5, imageIndex: 0 },
      { sku: "MUO-BLK-L", size: "L", color: "Jet Black", colorHex: "#141414", stock: 7, imageIndex: 0 },
      { sku: "MUO-OLI-L", size: "L", color: "Olive", colorHex: "#555B4A", stock: 4, imageIndex: 1 },
      { sku: "MUO-SND-XL", size: "XL", color: "Sand", colorHex: "#C7B8A1", stock: 2, imageIndex: 1 },
    ],
    featured: true,
    isNewArrival: true,
    isPublished: true,
    tags: ["overshirt", "mens", "streetwear"],
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
  },
  {
    id: "prod-leather-penny-loafer",
    slug: "classic-leather-penny-loafer",
    name: "Classic Leather Penny Loafer",
    description:
      "Supple leather loafer with cushioned insole and stitched rubber outsole built for comfortable all-day wear.",
    category: "shoes",
    priceKobo: nairaToKobo(45000),
    images: [
      {
        publicId: "mock/shoe-loafer-espresso",
        url: "/images/catalog/prod-loafer-1200.jpg",
        alt: "Classic Leather Penny Loafer in Espresso",
      },
      {
        publicId: "mock/shoe-loafer-plinth",
        url: "/images/cat-shoes.jpg",
        alt: "Classic Leather Penny Loafer studio angle",
      },
    ],
    variants: [
      { sku: "SHL-ESP-41", size: "41", color: "Espresso", colorHex: "#4A3228", stock: 3, imageIndex: 0 },
      { sku: "SHL-ESP-42", size: "42", color: "Espresso", colorHex: "#4A3228", stock: 4, imageIndex: 0 },
      { sku: "SHL-ESP-43", size: "43", color: "Espresso", colorHex: "#4A3228", stock: 1, imageIndex: 0 },
      { sku: "SHL-BLK-42", size: "42", color: "Black", colorHex: "#161616", stock: 0, imageIndex: 1 },
      { sku: "SHL-BLK-43", size: "43", color: "Black", colorHex: "#161616", stock: 2, imageIndex: 1 },
    ],
    featured: true,
    isNewArrival: true,
    isPublished: true,
    tags: ["loafers", "shoes", "leather"],
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
  },
  {
    id: "prod-structured-tote-bag",
    slug: "minimalist-structured-tote-bag",
    name: "Minimalist Structured Tote Bag",
    description:
      "Spacious everyday tote with reinforced top handles, magnetic closure, and detachable shoulder strap.",
    category: "bags",
    priceKobo: nairaToKobo(28000),
    images: [
      {
        publicId: "mock/bag-tote-cream",
        url: "/images/prod-tote-bag.svg",
        alt: "Minimalist Structured Tote Bag in Cream",
      },
      {
        publicId: "mock/bag-tote-studio",
        url: "/images/cat-bags.svg",
        alt: "Minimalist Structured Tote Bag side view",
      },
    ],
    variants: [
      { sku: "BGT-CRM-OS", size: "One Size", color: "Cream", colorHex: "#EFEAE1", stock: 6, imageIndex: 0 },
      { sku: "BGT-BLK-OS", size: "One Size", color: "Black", colorHex: "#191919", stock: 4, imageIndex: 1 },
      { sku: "BGT-TAN-OS", size: "One Size", color: "Cognac", colorHex: "#8C583A", stock: 3, imageIndex: 0 },
    ],
    featured: true,
    isNewArrival: true,
    isPublished: true,
    tags: ["tote", "bags", "everyday"],
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
  },
  {
    id: "prod-womens-midi-wrap-dress",
    slug: "draped-belted-wrap-dress",
    name: "Draped Belted Wrap Dress",
    description:
      "Flattering A-line wrap silhouette with soft waist tie, breathable viscose blend, and refined midi length.",
    category: "womens-wear",
    priceKobo: nairaToKobo(34000),
    images: [
      {
        publicId: "mock/womens-wrap-camel",
        url: "/images/prod-wrap-dress.svg",
        alt: "Draped Belted Wrap Dress in Camel",
      },
    ],
    variants: [
      { sku: "WWD-CML-S", size: "S", color: "Camel", colorHex: "#C9A88E", stock: 3 },
      { sku: "WWD-CML-M", size: "M", color: "Camel", colorHex: "#C9A88E", stock: 5 },
      { sku: "WWD-CML-L", size: "L", color: "Camel", colorHex: "#C9A88E", stock: 2 },
      { sku: "WWD-ESP-M", size: "M", color: "Espresso", colorHex: "#4E3729", stock: 4 },
      { sku: "WWD-ESP-XL", size: "XL", color: "Espresso", colorHex: "#4E3729", stock: 2 },
    ],
    featured: true,
    isNewArrival: false,
    isPublished: true,
    tags: ["dress", "wrap", "womens"],
    createdAt: "2026-11-28T10:00:00.000Z",
    updatedAt: "2026-11-28T10:00:00.000Z",
  },
  {
    id: "prod-mens-striped-knit-polo",
    slug: "striped-cotton-knit-polo",
    name: "Striped Cotton Knit Polo",
    description:
      "Relaxed-fit collared polo knitted from soft combed cotton with tonal stone and espresso stripes.",
    category: "mens-wear",
    priceKobo: nairaToKobo(26500),
    compareAtPriceKobo: nairaToKobo(30000),
    images: [
      {
        publicId: "mock/mens-knit-polo",
        url: "/images/prod-knit-polo.svg",
        alt: "Striped Cotton Knit Polo",
      },
    ],
    variants: [
      { sku: "MKP-STN-M", size: "M", color: "Stone Stripe", colorHex: "#DDD4C6", stock: 6 },
      { sku: "MKP-STN-L", size: "L", color: "Stone Stripe", colorHex: "#DDD4C6", stock: 4 },
      { sku: "MKP-STN-XL", size: "XL", color: "Stone Stripe", colorHex: "#DDD4C6", stock: 3 },
      { sku: "MKP-BRN-M", size: "M", color: "Espresso", colorHex: "#4A382C", stock: 2 },
    ],
    featured: true,
    isNewArrival: false,
    isPublished: true,
    tags: ["polo", "knitwear", "mens"],
    createdAt: "2026-11-26T10:00:00.000Z",
    updatedAt: "2026-11-26T10:00:00.000Z",
  },
  {
    id: "prod-womens-block-heels",
    slug: "sculpted-strap-block-heels",
    name: "Sculpted Strap Block Heels",
    description:
      "Minimalist square-toe sandal heels with padded footbed and stable 3-inch architectural block heel.",
    category: "shoes",
    priceKobo: nairaToKobo(36000),
    images: [
      {
        publicId: "mock/shoe-block-heels",
        url: "/images/prod-block-heels.svg",
        alt: "Sculpted Strap Block Heels in Nude Tan",
      },
    ],
    variants: [
      { sku: "SBH-TAN-38", size: "38", color: "Warm Tan", colorHex: "#D5B297", stock: 4 },
      { sku: "SBH-TAN-39", size: "39", color: "Warm Tan", colorHex: "#D5B297", stock: 5 },
      { sku: "SBH-TAN-40", size: "40", color: "Warm Tan", colorHex: "#D5B297", stock: 2 },
      { sku: "SBH-BLK-39", size: "39", color: "Black", colorHex: "#181818", stock: 3 },
    ],
    featured: false,
    isNewArrival: true,
    isPublished: true,
    tags: ["heels", "shoes", "womens"],
    createdAt: "2026-11-25T10:00:00.000Z",
    updatedAt: "2026-11-25T10:00:00.000Z",
  },
  {
    id: "prod-everyday-crossbody-bag",
    slug: "flap-saddle-crossbody-bag",
    name: "Flap Saddle Crossbody Bag",
    description:
      "Compact pebbled faux-leather crossbody bag with brushed gold clasp and interior zip pocket.",
    category: "bags",
    priceKobo: nairaToKobo(23500),
    images: [
      {
        publicId: "mock/bag-crossbody-onyx",
        url: "/images/prod-crossbody-bag.svg",
        alt: "Flap Saddle Crossbody Bag in Onyx",
      },
    ],
    variants: [
      { sku: "FCB-ONX-OS", size: "One Size", color: "Onyx", colorHex: "#2A2623", stock: 7 },
      { sku: "FCB-ESP-OS", size: "One Size", color: "Espresso", colorHex: "#5B3E2E", stock: 4 },
    ],
    featured: false,
    isNewArrival: false,
    isPublished: true,
    tags: ["crossbody", "bags"],
    createdAt: "2026-11-24T10:00:00.000Z",
    updatedAt: "2026-11-24T10:00:00.000Z",
  },
  {
    id: "prod-acetate-sunglasses",
    slug: "retro-frame-sunglasses",
    name: "Retro Frame Sunglasses",
    description:
      "UV400 protective lenses set in lightweight polished acetate frames with protective boutique pouch.",
    category: "accessories",
    priceKobo: nairaToKobo(14500),
    images: [
      {
        publicId: "mock/acc-sunglasses-tortoise",
        url: "/images/prod-sunglasses.svg",
        alt: "Retro Frame Sunglasses in Tortoise",
      },
    ],
    variants: [
      { sku: "ACS-TRT-OS", size: "One Size", color: "Tortoise", colorHex: "#5C3D28", stock: 8 },
      { sku: "ACS-BLK-OS", size: "One Size", color: "Obsidian", colorHex: "#141414", stock: 5 },
    ],
    featured: false,
    isNewArrival: true,
    isPublished: true,
    tags: ["sunglasses", "accessories"],
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
  },
  {
    id: "prod-classic-leather-belt",
    slug: "brushed-brass-leather-belt",
    name: "Brushed Brass Leather Belt",
    description:
      "Full-grain leather waist and trouser belt finished with a timeless brushed brass rectangular buckle.",
    category: "accessories",
    priceKobo: nairaToKobo(12000),
    images: [
      {
        publicId: "mock/acc-leather-belt",
        url: "/images/prod-leather-belt.svg",
        alt: "Brushed Brass Leather Belt in Espresso",
      },
    ],
    variants: [
      { sku: "BLB-ESP-M", size: "M", color: "Espresso", colorHex: "#3B291F", stock: 6 },
      { sku: "BLB-ESP-L", size: "L", color: "Espresso", colorHex: "#3B291F", stock: 4 },
      { sku: "BLB-BLK-M", size: "M", color: "Black", colorHex: "#151515", stock: 5 },
      { sku: "BLB-BLK-L", size: "L", color: "Black", colorHex: "#151515", stock: 3 },
    ],
    featured: false,
    isNewArrival: false,
    isPublished: true,
    tags: ["belt", "leather", "accessories"],
    createdAt: "2026-11-22T10:00:00.000Z",
    updatedAt: "2026-11-22T10:00:00.000Z",
  },
];
