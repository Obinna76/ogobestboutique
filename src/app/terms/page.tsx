import type { Metadata } from "next";
import { PolicyPage, PolicySection, ToConfirm } from "@/components/policy/PolicyPage";
import { STORE_INFO } from "@/lib/constants/store";

export const metadata: Metadata = {
  title: "Terms of Use",
  description: `The terms for shopping with ${STORE_INFO.name} online.`,
};

export default function TermsPage() {
  return (
    <PolicyPage
      title="Terms of Use"
      intro={`These terms apply when you use the ${STORE_INFO.name} website and place an order with us. Please read them before you buy.`}
    >
      <PolicySection heading="Using the website">
        <p>You agree to give accurate contact and delivery details when you order, and to keep your account and sign-in details private.</p>
      </PolicySection>

      <PolicySection heading="Prices and payment">
        <p>All prices are in Nigerian Naira. Delivery fees depend on the state you are delivering to and are shown before you pay.</p>
        <p>We accept payment through Paystack. Your order is confirmed once payment is verified.</p>
      </PolicySection>

      <PolicySection heading="Sellers on OgoBest">
        <p>Some products are sold by independent sellers. OgoBest collects payment for them, arranges delivery and pays each seller their share after the order is complete. Each product page names the seller and the state it is sold from.</p>
      </PolicySection>

      <PolicySection heading="Delivery and confirmation">
        <p>Sellers must hand their items over for delivery within 48 hours of your order being paid. Once your order is delivered, please confirm receipt on the tracking page. If you do not confirm, the order closes automatically three days after delivery.</p>
        <p>
          Details of delivery problems, cancellations and refunds are in our <a className="font-semibold text-ink underline" href="/returns">Returns and refunds policy</a>.
        </p>
      </PolicySection>

      <PolicySection heading="Acceptable use">
        <p>Do not use the site to commit fraud, place orders you do not intend to pay for, post false information, or interfere with how the site works.</p>
      </PolicySection>

      <PolicySection heading="Our responsibility">
        <p>
          Nothing in these terms limits any rights you have under Nigerian consumer law.
        </p>
      </PolicySection>

      <PolicySection heading="Governing law">
        <p>
          These terms are governed by the laws of the Federal Republic of Nigeria.{" "}
          <ToConfirm>the court or dispute process to use, and the registered business name the terms are made with.</ToConfirm>
        </p>
      </PolicySection>

      <PolicySection heading="Changes to these terms">
        <p>We may update these terms. Changes apply to orders placed after they are published.</p>
      </PolicySection>
    </PolicyPage>
  );
}
