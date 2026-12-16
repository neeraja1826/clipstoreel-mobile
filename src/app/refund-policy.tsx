import React from "react";
import LegalPage from "../components/LegalPage";

export default function RefundPolicyScreen() {
  return (
    <LegalPage
      title="Refund & Cancellation Policy"
      eyebrow="Billing & Razorpay Payments"
      effectiveDate="December 4, 2026"
      highlightTitle="One-Time Credit Packs"
      highlightText="There is no recurring billing or auto-debit. Approved refunds are returned to the original payment method within 5–7 business days."
      sections={[
        {
          title: "1. Free Preview Before Purchase",
          paragraphs: [
            "Every template, including Pro templates, can be previewed before purchase. Test the template and device compatibility before buying.",
          ],
        },
        {
          title: "2. Cancellation",
          paragraphs: [
            "Because Pro Packs are one-time purchases rather than subscriptions, there is no recurring cancellation. Once credits are delivered, an order cannot be cancelled.",
          ],
        },
        {
          title: "3. Refund Eligibility",
          paragraphs: [
            "Purchases are non-refundable after any Pro credit or feature has been used. Full refund or credit resolution applies to failed debit, duplicate payment, or unused packs requested within 48 hours.",
          ],
        },
        {
          title: "4. Processing Timeline",
          paragraphs: [
            "Requests are reviewed within 2 business days. Approved refunds are initiated through Razorpay and typically reflect within 5–7 business days.",
          ],
        },
        {
          title: "5. Request Support",
          paragraphs: [
            "Include your registered email and Razorpay Order ID or Payment ID when requesting support.",
          ],
        },
      ]}
    />
  );
}
