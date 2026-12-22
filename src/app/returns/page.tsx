import type { Metadata } from "next";
import { PolicyPage, PolicySection, ToConfirm } from "@/components/policy/PolicyPage";
import { STORE_INFO } from "@/lib/constants/store";

export const metadata: Metadata = {
  title: "Returns and Refunds",
  description: `How returns, cancellations and refunds work at ${STORE_INFO.name}.`,
};

export default function ReturnsPage() {
  return (
    <PolicyPage
      title="Returns and Refunds"
      intro="This page explains how to confirm your delivery, what happens when a seller cannot hand over your items, how to return an item, and how refunds are paid."
    >
      <PolicySection heading="Confirming your delivery">
        <p>
          Open your order on the tracking page and tap <strong className="text-ink">Received</strong> once your items arrive. If you do not confirm, the order closes automatically three days after delivery and the seller is paid.
        </p>
      </PolicySection>

      <PolicySection heading="When a seller cannot hand over your items">
        <p>
          Sellers must hand their items to us within 48 hours of your order being paid. If a seller misses that deadline, the items from that seller are cancelled and you are refunded for them. Items from other sellers in the same order are still delivered.
        </p>
        <p>
          We will email you when this happens. To receive your refund, add your bank account on the tracking page using your order code and phone number. Nothing else is needed.
        </p>
      </PolicySection>

      <PolicySection heading="Returns and exchanges">
        <p>
          <ToConfirm>whether returns or exchanges are accepted, how many days after delivery the customer has to ask, which items are excluded (for example worn, altered or sale items), and who pays for return delivery.</ToConfirm>
        </p>
        <p>
          To start a return, contact us at {STORE_INFO.phoneDisplay} or on WhatsApp with your order code.
        </p>
      </PolicySection>

      <PolicySection heading="Wrong, faulty or damaged items">
        <p>
          If an item is the wrong one, faulty or damaged, tell us within <ToConfirm>number of days</ToConfirm> with a photo of the item and its packaging. We will arrange a replacement or refund.
        </p>
      </PolicySection>

      <PolicySection heading="How refunds are paid">
        <p>
          Refunds are paid to the bank account you add on the tracking page. <ToConfirm>how long a refund takes to reach the account after it is approved.</ToConfirm>
        </p>
      </PolicySection>

      <PolicySection heading="Cancelling an order">
        <p>
          <ToConfirm>whether a customer can cancel an order before it is handed over for delivery, and how to ask.</ToConfirm>
        </p>
      </PolicySection>
    </PolicyPage>
  );
}
