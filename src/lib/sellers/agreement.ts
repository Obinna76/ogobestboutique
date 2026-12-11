/** Client-safe. The seller agreement text shown on the application form. */

/** Bump this whenever the wording changes, so each seller's accepted version is on record. */
export const SELLER_AGREEMENT_VERSION = "2026-12-11-v1";

export interface AgreementSection {
  heading: string;
  body: string[];
}

export const SELLER_AGREEMENT_TITLE = "OgoBest Boutique Seller Agreement";

export const SELLER_AGREEMENT: AgreementSection[] = [
  {
    heading: "1. Who this agreement is between",
    body: [
      "This agreement is between OgoBest Boutique, Ogbete Main Market, Holy Ghost Park, Enugu (\"OgoBest\"), and the business named in your seller application (\"you\").",
    ],
  },
  {
    heading: "2. Listing products",
    body: [
      "You may list only products you own or are authorised to sell. Product names, descriptions, prices, photos, sizes, colours and stock counts must be accurate.",
      "Every product you post is reviewed by OgoBest and goes live only after approval. Editing an approved product sends it back for review.",
      "OgoBest may reject or remove any listing that is misleading, counterfeit, unsafe, or prohibited by law.",
    ],
  },
  {
    heading: "3. How customers pay",
    body: [
      "Customers pay OgoBest, not you. You do not collect payment from customers for orders placed on OgoBest.",
    ],
  },
  {
    heading: "4. Commission",
    body: [
      "OgoBest keeps 5% of the item price of each sale of your products. Delivery fees are not part of the item price and are not commissioned.",
    ],
  },
  {
    heading: "5. Delivering orders",
    body: [
      "When a paid order includes your items, you must pack and dispatch them within 48 hours of payment, and keep the delivery status updated in your seller dashboard.",
      "If your items are not delivered within 48 hours of payment, those items are cancelled, their stock is returned, and no commission or payout is due on them.",
    ],
  },
  {
    heading: "6. Refunds",
    body: [
      "If a customer is owed a refund because of a cancelled item, OgoBest refunds the customer after its own approval. The refund is taken from your share of that sale.",
    ],
  },
  {
    heading: "7. Payouts",
    body: [
      "OgoBest pays you your sales minus commission, by bank transfer to the account you gave in your application. Payouts are made manually by OgoBest, not automatically.",
      "A sale becomes payable when the customer confirms they received the order, or 3 days after delivery if the customer does not confirm.",
      "OgoBest will pay within 7 working days of the sale becoming payable.",
    ],
  },
  {
    heading: "8. Approval and suspension",
    body: [
      "OgoBest reviews every seller application and may approve, reject, suspend or reopen a seller account at its discretion.",
      "You must keep your bank account details, business name and address accurate. The bank account must belong to your business.",
    ],
  },
  {
    heading: "9. Customer information",
    body: [
      "You may use customer names, phone numbers and delivery addresses only to fulfil their orders. You may not use them for marketing or share them with anyone else.",
    ],
  },
  {
    heading: "10. Disputes",
    body: [
      "If a customer disputes an order, OgoBest decides the outcome in good faith after looking at the order record and both sides' information.",
    ],
  },
  {
    heading: "11. Changes and governing law",
    body: [
      "OgoBest may update this agreement. Updated terms apply to orders placed after they are published, and you will be asked to accept them again.",
      "This agreement is governed by the laws of the Federal Republic of Nigeria.",
    ],
  },
];
