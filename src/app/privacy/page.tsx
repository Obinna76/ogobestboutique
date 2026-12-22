import type { Metadata } from "next";
import { PolicyPage, PolicySection, ToConfirm } from "@/components/policy/PolicyPage";
import { STORE_INFO } from "@/lib/constants/store";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: `How ${STORE_INFO.name} collects, uses and protects your personal information.`,
};

export default function PrivacyPage() {
  return (
    <PolicyPage
      title="Privacy Policy"
      intro={`This page explains what personal information ${STORE_INFO.name} collects when you shop with us, why we need it, and the choices you have.`}
    >
      <PolicySection heading="What we collect">
        <p>When you place an order we collect your full name, phone or WhatsApp number, email address, delivery state, and street address with landmark. We also keep your order history and its payment status.</p>
        <p>If you create an account we keep your sign-in details and any saved delivery address. Your cart and in-progress checkout are kept in your browser for the current tab only.</p>
        <p>
          Sellers and riders also give us business or personal details, a bank account for payouts, and a live selfie taken when they register. These are used only to verify their identity and to pay them.
        </p>
      </PolicySection>

      <PolicySection heading="How we use it">
        <ul className="list-disc space-y-2 pl-5">
          <li>To take, confirm and deliver your order.</li>
          <li>To send order updates by email and WhatsApp, and to let you track your order.</li>
          <li>To process refunds and payments to sellers and riders.</li>
          <li>To prevent fraud and keep the store safe for everyone.</li>
        </ul>
      </PolicySection>

      <PolicySection heading="Who we share it with">
        <p>We share only what each service needs to do its job:</p>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong className="text-ink">Paystack</strong> processes card, bank transfer and USSD payments. We never see or store your card details.
          </li>
          <li>
            <strong className="text-ink">Sellers and riders</strong> receive your name, phone number and delivery address only for the orders they handle.
          </li>
          <li>
            <strong className="text-ink">Service providers</strong> host our database, product images and transactional emails.
          </li>
        </ul>
              </PolicySection>

      <PolicySection heading="How long we keep it">
        <p>
          <ToConfirm>how long order records, account details and seller or rider documents are kept, and the reason for each period.</ToConfirm>
        </p>
      </PolicySection>

      <PolicySection heading="Your choices">
        <p>
          You can ask us to see, correct or delete your personal information. You can also unsubscribe from marketing emails using the link in any email we send. Some records, such as completed orders and payment records, must be kept for accounting and legal reasons, and we will tell you if that applies to your request.
        </p>
      </PolicySection>

      <PolicySection heading="Security">
        <p>
          Our pages use secure connections. Access to order and payout information is limited to staff who need it, and payouts require admin approval above a set amount.
        </p>
      </PolicySection>

      <PolicySection heading="Who is responsible">
        <p>
          <ToConfirm>the registered business name, registration number and the contact for data-protection requests.</ToConfirm>
        </p>
        <p>
          We are based at {STORE_INFO.address.full}, and our head-office hours are {STORE_INFO.hours.summary}.
        </p>
      </PolicySection>

      <PolicySection heading="Changes to this policy">
        <p>We may update this page. Changes take effect when they are published here.</p>
      </PolicySection>
    </PolicyPage>
  );
}
