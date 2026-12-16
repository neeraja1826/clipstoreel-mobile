import React from "react";
import LegalPage from "../components/LegalPage";

export default function TermsScreen() {
  return (
    <LegalPage
      title="Terms of Service"
      eyebrow="Terms & Usage Guidelines"
      effectiveDate="December 5, 2026"
      highlightTitle="You Keep Ownership of Your Media"
      highlightText="You remain responsible for the rights and permissions required for every photo, clip, logo, and text you use."
      sections={[
        {
          title: "1. Acceptance of Terms",
          paragraphs: [
            "By using Clips to Reel, you agree to these Terms, the Privacy Policy, and the Refund & Cancellation Policy.",
          ],
        },
        {
          title: "2. Content Responsibility",
          paragraphs: [
            "Do not use the platform for unlawful, abusive, infringing, or unauthorized content. You confirm that you hold the required rights for all uploaded media.",
          ],
        },
        {
          title: "3. Music Copyright",
          paragraphs: [
            "Trending music is supplied as a beat-synchronization reference. Copyright remains with the respective owners. Use licensed audio when publishing to social platforms.",
          ],
        },
        {
          title: "4. Credits, Pro Packs & Watermarks",
          paragraphs: [
            "Free accounts include starter exports. Paid Pro Packs are one-time purchases with no recurring billing. Refunds follow the Refund & Cancellation Policy.",
          ],
        },
        {
          title: "5. Disclaimer",
          paragraphs: [
            "The service is provided as available. Export speed and compatibility depend on device hardware and software.",
          ],
        },
      ]}
    />
  );
}
