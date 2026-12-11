# OgoBest Boutique — Online Store Implementation Plan

## Store Profile & Technical Stack
- **Store Name**: OgoBest Boutique
- **Physical Location**: Ogbete Main Market, Holy Ghost Park, Enugu 400102, Nigeria
- **Hours**: Monday – Saturday, 8:00 AM – 4:00 PM (Closed Sundays)
- **Phone / WhatsApp**: `+234 708 331 6507`
- **Highlights**: Unisex, wheelchair-friendly entrance; In-store shopping, pickup, and delivery
- **Categories**: Women's Wear, Men's Wear, Shoes, Bags, Accessories
- **Stack**: Next.js (App Router) + TypeScript (`strict`) + Tailwind CSS + Cloudinary + Firebase (Firestore, Auth, Admin SDK) + Paystack + Zod

> **Working Approach**: Build phase by phase. Each UI-heavy phase starts cleanly with typed placeholder data so you can share your UI design for that section, review it visually, and lock it in before we wire up the live backend.

---

## Phase 1 — Project Foundation, Types & Env Placeholders *(Completed)*
**Goal**: Initialize the Next.js + TypeScript + Tailwind workspace cleanly with no broken dependencies and full placeholder configuration.

- Scaffold Next.js (App Router), TypeScript (`strict: true`), Tailwind CSS, ESLint, and `lucide-react`.
- Organize folder structure:
  - `src/app/` (routes & API endpoints)
  - `src/components/` (`layout/`, `home/`, `shop/`, `cart/`, `checkout/`, `tracking/`, `admin/`, `ui/`)
  - `src/lib/` (`firebase/`, `cloudinary/`, `payments/`, `utils/`)
  - `src/types/` (shared TypeScript models)
  - `src/data/` (temporary mock catalog for UI-first phases)
- Define core TypeScript interfaces:
  - `Product` & `ProductVariant` (separate stock count per `size` + `color`, SKU, color hex, image index)
  - `Category` (`womens-wear`, `mens-wear`, `shoes`, `bags`, `accessories`)
  - `CartItem`, `Order`, `TrackingEvent`, `StoreSettings`
- Create `.env.example` with placeholders for **Firebase**, **Cloudinary**, **Paystack**, **WhatsApp**, and **Bank Transfer** details (ready for you to paste keys later).
- Set up Nigerian Naira (`₦`) currency formatting utilities and base SEO metadata + `ClothingStore` JSON-LD schema for OgoBest Boutique.

**Exit Criteria**: App boots locally with clean Tailwind styling, typed models, and documented `.env.example`.

---

## Phase 2 — Global Layout & Home Page UI *(Completed)*
**Goal**: Implement the storefront shell and Home page matching your design.

- Build responsive **Header / Navbar**:
  - Brand logo/title (**OgoBest Boutique**)
  - Category links (Women's Wear, Men's Wear, Shoes, Bags, Accessories)
  - Search bar/modal trigger, **Track Order** link, and Cart drawer trigger with item count
- Build **Footer**:
  - Ogbete Main Market address, Mon–Sat 8:00 AM–4:00 PM hours, phone/WhatsApp link, and accessibility / Unisex badges
- Build **Home Page (`/`)** sections based on your UI:
  - Hero banner, Category showcase cards, Featured / New Arrivals grid, Why Shop With Us / Visit Our Enugu Store strip
- Populate with typed mock products so all visuals and mobile responsiveness can be tested immediately.

**Exit Criteria**: Home page, navigation, and footer match your provided UI across mobile and desktop.

---

## Phase 3 — Shop Catalog & Product Detail UI *(Completed)*
**Goal**: Let shoppers browse, filter, search, and select exact `Size × Color` variants.

- Build **Shop / Category Page (`/shop` & `/shop/[category]`)**:
  - Category tabs, search query, price range filter, size/color filter, and availability toggle
  - Product cards with Cloudinary-ready aspect ratios, Naira pricing, and quick stock indicators
- Build **Product Detail Page (`/shop/product/[slug]`)**:
  - Multi-image gallery with thumbnail switching / zoom
  - Interactive **Color + Size Variant Picker** showing live stock for the selected `(size, color)` pair (disabling out-of-stock combinations)
  - **Add to Cart** button + **"Order / Ask on WhatsApp"** pre-filled link (`+234 708 331 6507`)
  - Delivery & Ogbete Market Pickup summary tab

**Exit Criteria**: Shoppers can filter products, pick valid size/color variants, and add items to their cart using mock data.

---

## Phase 4 — Cart Drawer, Checkout & Visit Us UI *(Completed)*
**Goal**: Complete the full customer shopping journey UI before connecting live APIs.

- Build persistent **Cart Context / Store** (`localStorage`) + **Slide-Over Cart Drawer**:
  - Quantity increment/decrement capped at variant stock, item removal, subtotal in `₦`
- Build **Checkout Page (`/checkout`)**:
  - Customer contact form (Full Name, Phone/WhatsApp, optional Email)
  - Fulfillment selector:
    - **Delivery** (Enugu Metro vs. Interstate zones + delivery address)
    - **In-Store Pickup** (Free — Ogbete Main Market, Holy Ghost Park, Enugu)
  - Payment method selector:
    1. **Paystack** (Card, Bank Transfer, USSD)
    2. **Direct Bank Transfer + WhatsApp Proof**
    3. **Pay on Pickup** (available when Pickup is selected)
- Build **Visit Us / Contact Page (`/visit-us`)**:
  - Store hours, Google Maps directions to Ogbete Main Market / Holy Ghost Park, accessibility details, and WhatsApp contact CTA.

**Exit Criteria**: Complete end-to-end UI flow from Home → Product → Cart → Checkout works smoothly with mock submission.

---

## Phase 5 — Firebase & Cloudinary Integration (Live Data & Media)
**Goal**: Replace mock data with real Firebase persistence and Cloudinary image optimization.

- Configure **Firebase Client SDK** & **Firebase Admin SDK** (gracefully handling missing keys during local dev).
- Write **Firestore Security Rules**:
  - Public read for published products & store settings
  - Protected order reads and strict Admin-only writes for products, settings, and tracking updates
- Build **Cloudinary Integration**:
  - Optimized image helper (`f_auto, q_auto`, responsive sizing)
  - Server-side signed upload endpoint (`/api/cloudinary/sign`) for admin uploads
- Wire `/`, `/shop`, and `/shop/product/[slug]` to live Firestore data + create a seed script to populate initial products across your 5 categories.

**Exit Criteria**: Storefront renders real products from Firestore and optimized images from Cloudinary once keys are added.

---

## Phase 6 — Live Checkout Backend, Paystack & Order Creation
**Goal**: Make all three payment methods secure, transactional, and production-ready.

- Add **Zod validation** for all checkout payloads.
- Build **Server-Side Checkout API (`/api/checkout`)** using **Firestore `runTransaction`**:
  - Re-read product prices & `(size, color)` variant stock from Firestore (never trusting client totals)
  - Generate unique human-friendly Order Code (e.g., `OGB-2026-1042`)
  - Handle each payment method cleanly:
    - **Paystack**: Initialize transaction → redirect/popup → verify via HMAC-signed webhook (`/api/webhooks/paystack`) idempotently before marking `paid` and deducting variant stock
    - **Bank Transfer + WhatsApp**: Reserve/deduct variant stock, mark `awaiting_transfer`, display boutique bank details, and provide a one-click WhatsApp confirmation message
    - **Pay on Pickup**: Reserve/deduct variant stock, mark `pay_on_pickup`, and attach pickup hours/instructions

**Exit Criteria**: Real orders can be placed via Paystack, Bank Transfer, and Pay on Pickup without overselling or price tampering.

---

## Phase 7 — Live Order & Delivery Tracking *(UI Completed · Live Firestore Wiring Pending Phases 5–6)*
**Goal**: Let customers track exactly where their delivery or pickup order currently is in real time.

- [x] Build **Track Order Lookup Page (`/track`)** (Order Code + Phone Number lookup with sample & local checkout preview).
- [x] Build **Live Order & Tracking Page (`/orders/[orderId]`)** (Dark map/progress cards, courier/rider info, route overview, and timestamped checkpoint timeline).
- [ ] **Pending Backend Wiring (in Phases 5–6)**: Replace `tracking-service.ts` mock/local lookup with Firestore real-time `onSnapshot` listener and server-verified lookup API.

---

## Phase 8 — Admin Dashboard *(UI Completed · Live Firebase & Cloudinary Wiring Pending Phases 5–6)*
**Goal**: Give you full control over inventory, payments, and live delivery tracking without touching code.

- [x] Build **Admin Auth Login Shell (`/admin/login`)** ready for Firebase Auth role verification.
- [x] Build **Overview Dashboard (`/admin`)**: 4 KPI cards, Sales Report curve chart, recent orders table, and top product spotlight.
- [x] Build **Products & `Size × Color` Stock Matrix Manager**: Add/edit/publish products and adjust stock per `(size, color)` SKU.
- [x] Build **Orders & Live Delivery Tracking Updater**: Filter orders, confirm Bank Transfers, and push live tracking status, location, rider/waybill, and ETA updates.
- [x] Build **Store Settings Panel**: Delivery fees, bank transfer details, announcement banner, and service readiness checklist.
- [ ] **Pending Backend Wiring (in Phases 5–6)**: Connect Firebase Auth guard, Firestore mutations, and Cloudinary signed multi-image uploads.

---

## Phase 9 — QA, Security Hardening & Launch Checklist
**Goal**: Verify reliability, speed, and security before going live.

- Test all 3 payment flows (including Paystack webhook retries & concurrent last-item checkout).
- Verify Firestore Security Rules and Admin route protection.
- Audit mobile responsiveness, accessibility (keyboard nav, contrast, alt text), and Core Web Vitals.
- Prepare **Vercel Deployment Checklist** (adding production Firebase, Cloudinary, and Paystack live keys + configuring the Paystack webhook URL).

---

## Phase 10 — Seller Marketplace *(Built and pushed · Browser testing pending)*
**Goal**: Let approved local businesses sell through OgoBest Boutique. Customers pay OgoBest; OgoBest handles delivery follow-up and pays each seller manually.

**Business rules (agreed)**
- Commission: 5% per seller.
- Sellers are approved manually by admin.
- Payouts are manual (no automated transfers).
- One order can contain items from several sellers.
- Seller must deliver within 48 hours of payment, or the item is cancelled.
- If the item was paid for, the buyer provides bank details and the admin approves and sends the refund manually.
- Customer confirms "Received"; if they don't, the order auto-completes after 3 days.

**Done**
- [x] **Sell With Us** page (`/sell`): application form (business name, address, bank account verified via Paystack, shop front image). Submitted details are shown read-only regardless of status.
- [x] **Seller dashboard** (`/seller`): Products tab (create/edit; edits reset to "pending review"; can set live only when approved; stock per size/colour) and Orders tab (own items only, customer name/phone/address, 48-hour deadline, forward-only delivery steps).
- [x] **Admin Sellers tab**: refund requests panel, then sellers list filtered by status. Each seller card collapses to a summary row; details and Approve/Reject/Suspend/Reopen show on expand.
- [x] **Admin seller page** (`/admin/sellers/[sellerId]`): same collapsible seller section, plus the seller's products with product Approve/Reject.
- [x] **Product review**: admin approves or rejects seller products; only approved products go live.
- [x] **Seller ticks**: blue tick for admin-posted products, yellow tick for seller-posted products (labels on product cards and in admin).
- [x] **Order tracking**: customer sees per-seller delivery progress, confirms receipt, and can submit refund bank details when a seller item is cancelled.
- [x] **Auto-complete**: daily Vercel cron (`/api/cron/complete-orders`, 06:00) completes orders 3 days after delivery, protected by `CRON_SECRET`.
- [x] **Late-item cancellation**: cron-based check cancels undelivered seller items 48 hours after payment, restores stock, and opens a refund request when the order was paid.
- [x] **Firestore rules** for `sellers` (owner read only, no client writes), deployed.

**Still to do**
- [ ] Test the full flow in the browser: apply → approve → post product → approve product → order → deliver → confirm → payout records.
- [ ] Test a refund end to end (cancel → bank details → admin approve → mark refunded).
- [ ] Confirm `CRON_SECRET` is set in production and the cron runs on schedule.
- [ ] Backfill the `email` on user profiles when it is missing (e.g., accounts created with Google sign-in).
- [ ] Decide on Firestore quota: Blaze billing and/or a separate dev Firebase project before launch.
