import React from "react";
import LegalPage from "../components/LegalPage";

export default function PrivacyScreen() {
  return (
    <LegalPage
      title="Privacy Policy"
      eyebrow="Privacy & Data Protection"
      effectiveDate="November 26, 2026"
      highlightTitle="Your Media Stays on Your Device"
      highlightText="Photos, clips, logos, and exported reels are processed locally. Clips to Reel does not upload or store your media on its servers."
      sections={[
        {
          title: "1. Information We Collect",
          paragraphs: [
            "When you sign in with Google, we receive basic account profile information such as your name, email, and profile picture.",
            "We collect minimal non-media usage analytics to improve templates and platform performance.",
          ],
          bullets: [
            "Display name and Google email address",
            "Google profile picture URL",
            "Account role and watermark preferences",
          ],
        },
        {
          title: "2. How Your Media Is Handled",
          paragraphs: [
            "Beat syncing, cropping, Brand Outro compositing, and MP4 encoding run on your device. Uploaded media is temporary and cleared when the editor session ends.",
          ],
        },
        {
          title: "3. How We Use Your Data",
          paragraphs: [
            "Data is used for authentication, account settings, template performance, security, and abuse prevention.",
          ],
          bullets: [
            "We never sell or rent personal information",
            "We do not use uploaded media for advertising",
          ],
        },
        {
          title: "4. Data Retention & Account Deletion",
          paragraphs: [
            "Your basic profile remains active while your account is active. Request account deletion by emailing the registered address; deletion requests are completed within 7 business days.",
          ],
        },
      ]}
    />
  );
}
