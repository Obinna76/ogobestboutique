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
- Seller must hand each paid item over at a collection centre within **24 hours** of payment (buyer in the same state as the seller) or **72 hours** (buyer in another state), or the item is cancelled. Deadlines are per item. *(Replaces the old flat 48-hour rule; see Phases 11–12.)*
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
- [x] **Late-item cancellation**: cron-based check cancels undelivered seller items 48 hours after payment, restores stock, and opens a refund request when the order was paid. *(To change to the 24h/72h per-item rule in Phase 12.)*
- [x] **Firestore rules** for `sellers` (owner read only, no client writes), deployed.

**Still to do**
- [ ] Test the full flow in the browser: apply → approve → post product → approve product → order → deliver → confirm → payout records.
- [ ] Test a refund end to end (cancel → bank details → admin approve → mark refunded).
- [ ] Confirm `CRON_SECRET` is set in production and the cron runs on schedule.
- [ ] Backfill the `email` on user profiles when it is missing (e.g., accounts created with Google sign-in).
- [ ] Decide on Firestore quota: Blaze billing and/or a separate dev Firebase project before launch.

---

## Phase 11 — States, Shop Filter & Delivery Fees *(Built · browser testing pending)*
*Done: state list; customer state required (sign-up, phone step, checkout); checkout uses delivery state with admin-entered fees; admin Collection Centres tab with fee per state; seller state on application (locked for seller, admin can change it, products follow); shop All / My state / Other state filter; fees on product cards and cart.*
*Also done: Enugu-only wording corrected across the site; fee shown on product detail page.*
**Goal**: Serve all 36 Nigerian states + FCT. Customers see products from every state, can filter by state, and see the delivery fee before paying.

**Locations**
- **Head office**: Alaba Market, Lagos State.
- **Enugu**: Ogbete Main Market, Holy Ghost Park, Enugu — a **branch**. Enugu-only wording in the UI is to be corrected to match.
- **Every state has a collection centre.**
- The site is for all Nigerian states. Enugu and Lagos are the two physical locations, not the only places served.

**Customer side**
- [ ] State dropdown (36 states + FCT) at sign-up, saved on the user profile. Google sign-ups choose it at the existing phone step.
- [ ] Customers **must** have a state: required at sign-up, and asked on their next visit if missing (cannot check out without one).
- [ ] Checkout: the Enugu Metro / Interstate choice is replaced by a **delivery state** dropdown, pre-filled from the profile and changeable per order. Address and delivery note are always entered per order.
- [ ] Shop: products from **all states by default**. Filter buttons: **All states** (default), **My state**, **Other state** (opens a modal to pick a state). Filter uses the product's state.
- [ ] Each product card and the cart show the delivery fee to the selected/saved state.

**Seller side**
- [ ] Application asks for the seller's state. The state is saved on the seller record.
- [ ] Seller cannot change their state after registration. Only admin can edit it in the admin panel.

**Products**
- [ ] A product's state = its seller's state. Boutique-listed products use the head office state (Lagos) unless admin changes it.

**Delivery fees (set per state on each state's Collection Centre page — Phase 12)**
- **Default fees:** same-state ₦2,500 (goods from the buyer’s own state); other-state ₦5,500. Admin can change both on the Delivery Fees tab.
- **Per-state override:** admin can set a fee for other-state orders going to a particular state. Blank = the default.
- Fee is based on the **buyer's delivery state**. For a mixed cart with items from several states, one fee applies to the order: same-state fee only if every item is in the buyer's state, otherwise the other-state fee (or the destination state's own fee).

**Branding / UI corrections**
- [ ] Replace Enugu-only wording with all-states wording and the head office (Alaba Market, Lagos) in: store info constants, page titles and metadata, footer, Visit Us page, home trust strip, checkout copy, cart copy, order tracking location text, admin copy, and seeded/mock order data.

**Exit Criteria**: A customer in any state can sign up with their state, browse all products, filter by state, see the correct fee, and check out with their delivery state.

---

## Phase 12 — Collection Centre & Seller Handover *(Built · browser testing pending)*
*Done: seller marks "Delivered to collection centre" after Packed; admin Collected button per seller under each state on the Collection Centres tab; deadline 24h (same state) / 72h (other state) from payment, cancels and refunds as before; collected goods count as finished, so the 3-day auto-complete starts then.*
*Note: sellers without a state are treated as "other state" (72h) until admin sets their state.*
**Goal**: Sellers bring paid goods to a collection centre in their state; admin confirms collection and sends goods on to the buyer.

**Collection Centre (admin)**
- [ ] New **Collection Centre** tab in the admin dashboard, listing all 36 states + FCT.
- [ ] Opening a state shows:
  - that state's **delivery fee** (editable here at any time), and
  - sellers in that state with items waiting for collection (order code, item, size/colour, quantity).
- [ ] Each item has a **Collected** button. Clicking it confirms the goods are at the centre.

**Seller side (seller dashboard, Orders tab)**
- [ ] After **Packed**, a button **Delivered to collection centre**. This moves the item to *Awaiting collection*.

**Delivery steps (proposed)**
- awaiting_packing → packed → delivered_to_collection_centre (seller) → collected (admin) → out_for_delivery → delivered.
- Replaces the current *dispatched* step with *collected* (to confirm).

**Deadlines and cancellation (replaces the flat 48-hour rule)**
- Per item, measured from payment:
  - buyer in the **same state** as the seller → **24 hours** to reach the collection centre;
  - buyer in **another state** → **72 hours**.
- Items not handed over by the deadline are cancelled, stock is restored, and a refund is opened if the order was paid (existing refund flow).

**Data**
- [ ] `collectionCenters/{stateId}`: state, deliveryFeeKobo, updatedAt.
- [ ] Seller record: state (admin-editable only). Product: state.
- [ ] Seller item status: add delivered-to-collection-centre and collected timestamps.

**Exit Criteria**: A seller can mark goods delivered to the collection centre, admin can confirm collection by state, late items are cancelled on the 24h/72h rule, and fees come from each state's centre.

**Decisions confirmed**
- Fees are entered by admin per state; no default amounts.
- Enugu is a branch; every state has a collection centre.
- Customers must have a state before checkout.


---

## Phase 13 — Registration, Business Accounts & Workspaces *(Built and pushed · browser testing pending)*
**Goal**: Customers and business owners each get the right sign-up, and business accounts cannot mix with buyer accounts.

- [x] **Customer sign-up in four steps**: Name → Contact (WhatsApp, email) → Delivery (state, address, nearest bus stop) → Password. Google sign-ups complete a "one more step" screen (phone, WhatsApp, state, address, bus stop).
- [x] **Step-by-step partner applications**: Rider (5 steps), Seller (6 steps), Collection officer (3 steps). Each step has Back and Next; the last step submits.
- [x] **Partner portal**: `/business` hub with rider, seller and collection officer workspaces and a profile menu with editable details.
- [x] **Separate business accounts**: a business account is created with its own email and password (`POST /api/partner/register`). The server sets an `accountType: "partner"` custom claim, which the client cannot set.
- [x] **Customers cannot apply as a business**; application routes return a message pointing to the Business page.
- [x] **Business accounts cannot shop**: checkout, likes and order history refuse them (403). Customer pages (`/account`, `/likes`, `/track`, `/orders`) redirect them to their workspace.
- [x] **Workspace routes moved** from `/partner/...` to `/business/...`. Old `/rider` and `/seller` links redirect to the new pages.
- [x] **Wording**: "OgoBest Business", "Register a business", "Create business account". The seller page shows login and the application in place, instead of a link to another page.
- [ ] **Run the one-time migration** `POST /api/admin/partner-accounts` (admin token) so that riders, sellers and officers who applied before this change get the business claim.
- [ ] Browser test: customer sign-up, Google sign-up, each partner application, business sign-up, redirects.

---

## Phase 14 — Live Selfie Verification for Business Accounts *(Built · not yet committed · browser testing pending)*
**Goal**: Every business applicant proves a real person is applying, using a live camera selfie.

- [x] **Live selfie step** in the rider, seller and collection officer applications. Camera only; there is no file upload. The person looks straight ahead, then does two challenges in random order: blink, and turn their head to one side. Checks run in the browser with MediaPipe Face Landmarker. Three frames are captured.
- [x] **Private frames**: uploaded as authenticated Cloudinary images in `ogobest/selfies`. Never public.
- [x] **Server checks**: one-time nonce that expires after 5 minutes; frame names must match the nonce; frames must exist on Cloudinary before the application is saved.
- [x] **Existing business accounts** without a selfie see the selfie step before their workspace (`SelfieGate`). New applicants are not blocked.
- [x] **Admin review**: frames shown on rider, collection officer and seller records through short-lived signed links. Approving a record without a selfie returns 409.
- [x] **Packages added**: `@mediapipe/tasks-vision`, `cloudinary`.
- [ ] Browser test with a real camera: challenges pass for real movement and fail for a still photo.
- [ ] Confirm the turn check direction (it currently accepts either side).
- [ ] Test the private frames: a direct Cloudinary URL without a signature must not load.

---

## Phase 15 — Customer Account, Orders & Order Page *(Built and pushed · browser testing pending)*
**Goal**: Customers can see every order and its exact stage, with the detail on its own page.

- [x] **Orders list** (`/track`): one compact row per order with a status dot (yellow = payment awaiting confirmation, steady green = ready, pulsing green = in transit or out for delivery, grey = delivered or completed, red = cancelled), plus the order date and time.
- [x] **Order page** (`/orders/[orderId]`): one stage card with the order code and a "More details" button; Order received card; rider card; items, totals and WhatsApp support.
- [x] **More details page** (`/orders/[orderId]/details`): route map card, Delivery Checkpoint History, and sellers in the order with each shop's state and a location icon.
- [x] **Seller location on lookup**: state only. Street address and bank details stay private.

---

## Phase 16 — Navigation, Admin Tools & Partner Pages *(Built and pushed · browser testing pending)*
**Goal**: Simpler navigation outside the home page, safe admin deletes, and cleaner partner lists.

- [x] **Header outside the home page**: a back arrow replaces the menu, and the page name replaces the OGOBEST wordmark. Business accounts don't see the cart or likes icons.
- [x] **Admin delete** for riders, collection officers and sellers. A seller with any order cannot be deleted; deleting a seller also removes their products.
- [x] **Partner lists**: compact one-row tracking cards for riders (buckets, single deliveries), sellers (orders) and collection officers.
- [x] **Rider delivery page**: route map backdrop on the tracking card.
- [ ] Browser check of the header on mobile and desktop, and of the page names for every route.
