import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Crown,
  Gift,
  Mail,
  MessageCircle,
  Receipt,
  Shield,
  ShieldCheck,
  Sparkles,
  Ticket,
  Zap,
} from "lucide-react-native";
import { useAuth } from "../context/AuthContext";
import {
  formatInrFromPaise,
  getBillingPlan,
  getPackPricingBreakdown,
  getProfile,
  type BillingPlanResponse,
  type ProfileResponse,
} from "../services/billing";
import {
  fetchFeedbackStatus,
  isFeedbackSuppressedLocally,
} from "../services/growth";
import { copyOrShareText } from "../utils/clipboard";
import { BrandLogo } from "./BrandLogo";
import { UserAccountMenu } from "./UserAccountMenu";
import { UpgradeProModal } from "./UpgradeProModal";
import { UpgradeFeedbackModal } from "./UpgradeFeedbackModal";
import { CLIPSTOREEL_LEGAL_URLS } from "../constants/legalUrls";

interface PricingScreenContentProps {
  isTab?: boolean;
}

export const PricingScreenContent: React.FC<PricingScreenContentProps> = ({
  isTab = false,
}) => {
  const {
    session,
    signInWithGoogle,
    refreshProfile,
    openInviteModal,
    openReferralEntryModal,
  } = useAuth();
  const [plan, setPlan] = useState<BillingPlanResponse | null>(null);
  const [profile, setProfile] = useState<ProfileResponse["profile"] | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const [referralEnabled, setReferralEnabled] = useState(true);

  const loadPricing = useCallback(async () => {
    try {
      setError("");
      const [planResponse, profileResponse, feedbackStatus] = await Promise.all(
        [
          getBillingPlan(),
          session ? getProfile().catch(() => null) : Promise.resolve(null),
          fetchFeedbackStatus().catch(() => null),
        ],
      );
      setPlan(planResponse);
      setProfile(profileResponse?.profile ?? null);
      if (feedbackStatus) {
        setReferralEnabled(Boolean(feedbackStatus.referralEnabled));
      }
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Unable to load pricing.",
      );
    } finally {
      setLoading(false);
    }
  }, [session]);

  useEffect(() => {
    void loadPricing();
  }, [loadPricing]);

  const handleBackPress = async () => {
    if (session && !(await isFeedbackSuppressedLocally())) {
      try {
        const status = await fetchFeedbackStatus();
        setReferralEnabled(status.referralEnabled);
        if (status.enabled && !status.alreadySubmitted) {
          setShowFeedbackModal(true);
          return;
        }
      } catch {
        // Ignore and navigate back
      }
    }
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(tabs)");
    }
  };

  const handleCopyOrder = async (text: string) => {
    await copyOrShareText(text, "Order ID");
    setCopiedId(text);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const pack = plan?.pack;
  const breakdown = pack ? getPackPricingBreakdown(pack) : null;
  const isProPackEnabled = plan?.proPackEnabled !== false && Boolean(pack);
  const isCheckoutEnabled =
    isProPackEnabled && plan?.checkoutEnabled !== false;
  const isRazorpayConfigured = plan?.razorpayConfigured !== false;
  const canPurchase = isCheckoutEnabled && isRazorpayConfigured;
  const planTier = profile?.plan_tier || "basic";
  const isPaid = Boolean(profile && planTier !== "basic");
  const isAdmin = profile?.role === "admin";
  const cleanCredits = profile?.clean_credits ?? 0;
  const watermarkedCredits = profile?.watermarked_credits ?? 0;
  const basicCredits = plan?.basic ?? {
    cleanCredits: 2,
    watermarkedCredits: 3,
    draftSlots: 0,
  };
  const basicTotalFree =
    (basicCredits.cleanCredits ?? 2) + (basicCredits.watermarkedCredits ?? 3);

  if (loading) {
    return (
      <SafeAreaView style={styles.safeRoot} edges={["top"]}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#f59e0b" />
          <Text style={styles.loadingText}>Loading plans & credits...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeRoot} edges={["top"]}>
      {/* Sticky Header matching website pricing/page.tsx */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          {!isTab && (
            <Pressable
              onPress={handleBackPress}
              style={styles.backBtn}
              accessibilityLabel="Back to home"
            >
              <ArrowLeft size={16} color="#64748b" />
            </Pressable>
          )}
          <BrandLogo size="sm" onPress={() => router.replace("/(tabs)")} />
        </View>

        <View style={styles.headerRight}>
          <UserAccountMenu compact />
          <Pressable
            onPress={() => router.push("/(tabs)/templates")}
            style={styles.browsePill}
          >
            <Text style={styles.browsePillText}>Browse</Text>
            <ArrowRight size={12} color="#ffffff" />
          </Pressable>
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* HERO — exact copy from website pricing/page.tsx */}
        <View style={styles.heroWrap}>
          {isProPackEnabled ? (
            <>
              <View style={styles.heroPill}>
                <Sparkles size={12} color="#d97706" />
                <Text style={styles.heroPillText}>
                  Simple One-Time Packs • Zero Subscriptions
                </Text>
              </View>

              <Text style={styles.heroTitle}>
                Start Free. Go <Text style={styles.heroTitlePro}>Pro</Text> When
                You&apos;re Ready.
              </Text>

              <Text style={styles.heroSubtitle}>
                Preview every template—including Pro templates—with your own
                photos first. Upgrade only when you want watermark-free exports
                and more credits.
              </Text>
            </>
          ) : (
            <>
              <View style={[styles.heroPill, styles.heroPillPurple]}>
                <Sparkles size={12} color="#7c3aed" />
                <Text style={[styles.heroPillText, { color: "#6b21a8" }]}>
                  Start Free • No Card Required
                </Text>
              </View>

              <Text style={styles.heroTitle}>
                Create Beat-Synced Reels{" "}
                <Text style={{ color: "#7c3aed" }}>Free.</Text>
              </Text>

              <Text style={styles.heroSubtitle}>
                Sign in with Google to get {basicCredits.cleanCredits}{" "}
                watermark-free exports plus {basicCredits.watermarkedCredits}{" "}
                bonus watermarked exports across all templates.
              </Text>
            </>
          )}

          {session && profile && (
            <View style={styles.accountPill}>
              <View style={styles.accountLeft}>
                <Text style={styles.accountLabel}>Account:</Text>
                {isAdmin ? (
                  <View style={styles.badgeAdmin}>
                    <Shield size={10} color="#7c3aed" />
                    <Text style={styles.badgeAdminText}>ADMIN</Text>
                  </View>
                ) : isPaid ? (
                  <View style={styles.badgePro}>
                    <Crown size={10} color="#b45309" fill="#f59e0b" />
                    <Text style={styles.badgeProText}>
                      {planTier.toUpperCase()}
                    </Text>
                  </View>
                ) : (
                  <View style={styles.badgeBasic}>
                    <Text style={styles.badgeBasicText}>BASIC</Text>
                  </View>
                )}
              </View>

              <View style={styles.accountRight}>
                <Zap size={13} color="#f59e0b" />
                {isAdmin ? (
                  <Text style={styles.accountCreditsStrong}>
                    Unlimited exports
                  </Text>
                ) : (
                  <Text style={styles.accountCreditsStrong}>
                    <Text style={{ color: "#047857" }}>
                      {cleanCredits} Clean
                    </Text>
                    <Text style={{ color: "#cbd5e1" }}> • </Text>
                    <Text style={{ color: "#b45309" }}>
                      {watermarkedCredits} WM
                    </Text>
                  </Text>
                )}
              </View>
            </View>
          )}
        </View>

        {error ? (
          <View style={styles.errorCard}>
            <Text style={styles.errorText}>{error}</Text>
            <Pressable onPress={loadPricing} style={styles.retryBtn}>
              <Text style={styles.retryText}>Retry</Text>
            </Pressable>
          </View>
        ) : null}

        {/* PRO PACK FIRST on mobile (order-1 md:order-2 on website) */}
        {isProPackEnabled && pack && breakdown && (
          <View style={styles.proCard}>
            <View style={styles.proTopRow}>
              <LinearGradient
                colors={["#fbbf24", "#f59e0b"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.proPackPill}
              >
                <Crown size={12} color="#020617" fill="#020617" />
                <Text style={styles.proPackPillText}>
                  {pack.name.toUpperCase()}
                </Text>
              </LinearGradient>
              <Text style={styles.mostPopularText}>Most Popular</Text>
            </View>

            <View>
              {breakdown.hasStrikeOff && (
                <View style={styles.strikeRow}>
                  <Text style={styles.proStrike}>
                    ₹{formatInrFromPaise(breakdown.originalPaise)}
                  </Text>
                  <View style={styles.offPill}>
                    <Text style={styles.offPillText}>
                      {breakdown.discountPercent}% OFF
                    </Text>
                  </View>
                </View>
              )}

              <View style={styles.proPriceRow}>
                <Text style={styles.proMainPrice}>
                  ₹{formatInrFromPaise(breakdown.basePaise)}
                </Text>
                <Text style={styles.proGstSuffix}>
                  {breakdown.hasGst ? "+ GST" : "one-time pack"}
                </Text>
              </View>

              <Text style={styles.proDesc}>
                {pack.creditsAdded} total exports, all Pro templates, and cloud
                drafts — no subscription.
              </Text>
            </View>

            <View style={styles.featuresList}>
              {[
                `${pack.cleanCreditsAdded} Watermark-Free Exports (stacks on any unused clean credits)`,
                `+${pack.watermarkedCreditsReset} Bonus Watermarked Exports after clean credits run out (${pack.creditsAdded} total)`,
                "Unlock exporting on every Pro template across all categories",
                `Save up to ${pack.draftSlots} private cloud drafts to resume editing anytime`,
                "One-time payment via UPI, Cards, or NetBanking — zero auto-debit",
              ].map((feat) => (
                <View key={feat} style={styles.featureRow}>
                  <View style={styles.proCheckWrap}>
                    <Check size={11} color="#fcd34d" strokeWidth={3} />
                  </View>
                  <Text style={styles.proFeatureText}>{feat}</Text>
                </View>
              ))}
            </View>

            <View style={styles.proCtaBlock}>
              {canPurchase ? (
                <Pressable
                  onPress={() => {
                    if (!session) {
                      router.push("/(auth)/login");
                      return;
                    }
                    setShowUpgradeModal(true);
                  }}
                  style={({ pressed }) => [
                    styles.buyBtnWrap,
                    pressed && styles.pressed,
                  ]}
                >
                  <LinearGradient
                    colors={["#fbbf24", "#f97316", "#f43f5e"]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.buyBtnGradient}
                  >
                    <Crown size={16} color="#ffffff" />
                    <Text style={styles.buyBtnText}>
                      {isPaid
                        ? `Top Up +${pack.cleanCreditsAdded} Clean Exports — ₹${formatInrFromPaise(breakdown.totalPaise)}`
                        : `Upgrade to Pro — ₹${formatInrFromPaise(breakdown.totalPaise)}`}
                    </Text>
                  </LinearGradient>
                </Pressable>
              ) : (
                <View style={styles.checkoutPausedBox}>
                  <Sparkles size={15} color="#f59e0b" />
                  <Text style={styles.checkoutPausedText}>
                    {isCheckoutEnabled
                      ? "Razorpay checkout is being configured. Contact support for assistance."
                      : "Online payments are paused right now. Contact support for assistance."}
                  </Text>
                </View>
              )}

              {breakdown.hasGst && (
                <Text style={styles.proGstTotal}>
                  ₹{formatInrFromPaise(breakdown.basePaise, true)} + ₹
                  {formatInrFromPaise(breakdown.gstPaise, true)} GST (
                  {breakdown.gstPercent}%) = ₹
                  {formatInrFromPaise(breakdown.totalPaise, true)} total
                </Text>
              )}

              {canPurchase && (
                <View style={styles.razorpayTrustRow}>
                  <ShieldCheck size={13} color="#34d399" />
                  <Text style={styles.razorpayTrustText}>
                    Secured by Razorpay • Instant activation
                  </Text>
                </View>
              )}
            </View>
          </View>
        )}

        {/* BASIC CARD SECOND on mobile — matching website gradient & web copy */}
        <LinearGradient
          colors={["#eef2ff", "#faf5ff", "#fdf4ff"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.basicCard}
        >
          <LinearGradient
            colors={["#d946ef", "#9333ea", "#4f46e5"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.basicTopStripe}
          />

          <View style={styles.basicHeaderRow}>
            <View style={styles.basicPill}>
              <Text style={styles.basicPillText}>BASIC</Text>
            </View>
            <Text style={styles.freeForeverText}>Free Forever</Text>
          </View>

          <View>
            <View style={styles.basicPriceRow}>
              <Text style={styles.basicPrice}>₹0</Text>
              <Text style={styles.basicSuffix}>/ account</Text>
            </View>
            <Text style={styles.basicDesc}>
              Try beat-synced templates risk-free right on your device.
            </Text>
          </View>

          <View style={styles.featuresList}>
            {[
              `${basicCredits.cleanCredits} Watermark-Free Exports included free on signup`,
              `+${basicCredits.watermarkedCredits} Bonus Watermarked Exports (${basicTotalFree} total free exports)`,
              "Access to all Free templates + live preview on Pro templates",
              "Unlimited watermark-free exports in Custom Studio",
              "Instant on-device GPU rendering (1080p, 2K & 4K)",
            ].map((feat) => (
              <View key={feat} style={styles.featureRow}>
                <View style={styles.basicCheckWrap}>
                  <Check size={11} color="#7c3aed" strokeWidth={3} />
                </View>
                <Text style={styles.basicFeatureText}>{feat}</Text>
              </View>
            ))}
          </View>

          <Pressable
            onPress={() => {
              if (session) {
                router.push("/(tabs)/templates");
              } else {
                void signInWithGoogle();
              }
            }}
            style={styles.basicBtn}
          >
            <Text style={styles.basicBtnText}>
              {session ? "Explore Free Templates" : "Sign In Free with Google"}
            </Text>
          </Pressable>
        </LinearGradient>

        {/* INVITE & EARN FREE CLEAN EXPORTS BANNER (matches website) */}
        {referralEnabled && !isAdmin && (
          <LinearGradient
            colors={["#ecfdf5", "#f0fdfa", "#eef2ff"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.inviteBanner}
          >
            <View style={styles.inviteTopRow}>
              <View style={styles.inviteIconBox}>
                <Gift size={20} color="#ffffff" />
              </View>
              <View style={styles.inviteCopy}>
                <Text style={styles.inviteTitle}>
                  Want Free Watermark-Free Exports?
                </Text>
                <Text style={styles.inviteSub}>
                  Invite a friend — the moment they sign in with your referral
                  code, you automatically get{" "}
                  <Text style={styles.inviteBoldGreen}>
                    +1 Free Clean Export
                  </Text>
                  .
                </Text>
              </View>
            </View>

            <View style={styles.inviteActions}>
              <Pressable
                onPress={() => {
                  if (session) {
                    openInviteModal();
                  } else {
                    router.push("/(auth)/login");
                  }
                }}
                style={styles.invitePrimaryBtn}
              >
                <Gift size={14} color="#ffffff" />
                <Text style={styles.invitePrimaryBtnText}>
                  Get Invite Link
                </Text>
              </Pressable>

              <Pressable
                onPress={() => openReferralEntryModal("")}
                style={styles.inviteCodeBtn}
              >
                <Ticket size={13} color="#4338ca" />
                <Text style={styles.inviteCodeBtnText}>Have a Code?</Text>
              </Pressable>
            </View>
          </LinearGradient>
        )}

        {/* TRUST & SUPPORT BAR (matches website pricing/page.tsx) */}
        <View style={styles.supportCard}>
          <Text style={styles.supportTitle}>
            Questions about credits or payments?
          </Text>
          <Text style={styles.supportSub}>
            Reach our Hyderabad team directly on WhatsApp or email. View our{" "}
            <Text
              onPress={() =>
                void Linking.openURL(CLIPSTOREEL_LEGAL_URLS.refundPolicy)
              }
              style={styles.refundLink}
            >
              Refund &amp; Cancellation Policy
            </Text>
            .
          </Text>

          <View style={styles.supportActions}>
            <Pressable
              onPress={() =>
                Linking.openURL(
                  "https://wa.me/919014068181?text=Hi%20Clips%20to%20Reel%20team%2C%20I%20have%20a%20question%20about%20the%20Pro%20Pack.",
                )
              }
              style={styles.supportWaBtn}
            >
              <MessageCircle size={14} color="#059669" />
              <Text style={styles.supportWaText}>WhatsApp</Text>
            </Pressable>
            <Pressable
              onPress={() => Linking.openURL("mailto:info@inteleraai.com")}
              style={styles.supportMailBtn}
            >
              <Mail size={14} color="#7c3aed" />
              <Text style={styles.supportMailText}>Email Us</Text>
            </Pressable>
          </View>
        </View>

        {/* PAYMENT HISTORY (Your Recent Purchases) */}
        {session && plan && plan.payments.length > 0 && (
          <View style={styles.receiptsSection}>
            <View style={styles.receiptsHeader}>
              <View style={styles.receiptsTitleRow}>
                <Receipt size={16} color="#7c3aed" />
                <Text style={styles.receiptsTitle}>Your Recent Purchases</Text>
              </View>
              <Text style={styles.ordersCountText}>
                {plan.payments.length}{" "}
                {plan.payments.length === 1 ? "order" : "orders"}
              </Text>
            </View>

            <View style={styles.receiptsList}>
              {plan.payments.map((payment) => {
                const orderId = payment.razorpay_order_id || payment.id;
                const creditLabel =
                  typeof payment.clean_credits_added === "number"
                    ? `+${payment.clean_credits_added} Clean · ${payment.watermarked_credits_reset ?? 3} WM`
                    : `+${payment.credits_added ?? 10} Credits`;
                const dateLabel = new Date(
                  payment.paid_at || payment.created_at,
                ).toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                });
                const isPaidStatus = payment.status === "paid";
                const isFailed = payment.status === "failed";

                return (
                  <View key={payment.id} style={styles.receiptCard}>
                    <View style={styles.receiptTop}>
                      <View>
                        <View style={styles.receiptAmountRow}>
                          <Text style={styles.receiptAmount}>
                            ₹{formatInrFromPaise(payment.amount_paise)}
                          </Text>
                          <View style={styles.creditEarnedPill}>
                            <Text style={styles.creditEarnedText}>
                              {creditLabel}
                            </Text>
                          </View>
                        </View>
                        <Text style={styles.receiptDate}>{dateLabel}</Text>
                      </View>
                      <View
                        style={[
                          styles.statusBadge,
                          isPaidStatus
                            ? styles.statusPaid
                            : isFailed
                              ? styles.statusFailed
                              : styles.statusPending,
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusBadgeText,
                            isPaidStatus
                              ? styles.statusPaidText
                              : isFailed
                                ? styles.statusFailedText
                                : styles.statusPendingText,
                          ]}
                        >
                          {payment.status}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.orderRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.orderLabel}>ORDER ID</Text>
                        <Text style={styles.orderIdText} numberOfLines={1}>
                          {orderId}
                        </Text>
                      </View>
                      <Pressable
                        onPress={() => handleCopyOrder(orderId)}
                        style={[
                          styles.copyOrderBtn,
                          copiedId === orderId && styles.copyOrderBtnDone,
                        ]}
                      >
                        {copiedId === orderId ? (
                          <Check size={12} color="#047857" />
                        ) : (
                          <Copy size={12} color="#475569" />
                        )}
                        <Text
                          style={[
                            styles.copyOrderText,
                            copiedId === orderId && { color: "#047857" },
                          ]}
                        >
                          {copiedId === orderId ? "Copied" : "Copy"}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        )}
      </ScrollView>

      <UpgradeProModal
        isOpen={showUpgradeModal}
        onClose={() => setShowUpgradeModal(false)}
        reason={isPaid ? "TOPUP" : "PRO_TEMPLATE_REQUIRED"}
        onSuccess={() => {
          void refreshProfile();
          void loadPricing();
        }}
      />

      <UpgradeFeedbackModal
        isOpen={showFeedbackModal}
        onClose={() => {
          setShowFeedbackModal(false);
          if (router.canGoBack()) router.back();
        }}
        triggerSource="pricing_exit"
        referralEnabled={referralEnabled}
        onOpenInviteModal={openInviteModal}
      />

    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeRoot: {
    flex: 1,
    backgroundColor: "#FDFDFF",
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  loadingText: {
    fontSize: 13,
    color: "#71717a",
    fontWeight: "600",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
    backgroundColor: "rgba(255, 255, 255, 0.92)",
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  backBtn: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    alignItems: "center",
    justifyContent: "center",
  },
  headerRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  browsePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#0f172a",
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 12,
  },
  browsePillText: {
    fontSize: 11.5,
    fontWeight: "700",
    color: "#ffffff",
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 14,
    paddingBottom: 36,
    gap: 16,
  },
  heroWrap: {
    alignItems: "center",
    paddingTop: 6,
    gap: 8,
  },
  heroPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#fffbeb",
    borderWidth: 1,
    borderColor: "#fde68a",
    paddingHorizontal: 11,
    paddingVertical: 4.5,
    borderRadius: 999,
  },
  heroPillPurple: {
    backgroundColor: "#faf5ff",
    borderColor: "#e9d5ff",
  },
  heroPillText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#92400e",
  },
  heroTitle: {
    fontSize: 26,
    fontWeight: "900",
    color: "#020617",
    textAlign: "center",
    letterSpacing: -0.6,
    lineHeight: 32,
  },
  heroTitlePro: {
    color: "#f97316",
  },
  heroSubtitle: {
    fontSize: 12.5,
    lineHeight: 19,
    color: "#64748b",
    textAlign: "center",
    maxWidth: 350,
  },
  accountPill: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 9,
    marginTop: 4,
  },
  accountLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  accountLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#64748b",
  },
  badgeAdmin: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#f3e8ff",
    borderWidth: 1,
    borderColor: "#e9d5ff",
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 999,
  },
  badgeAdminText: {
    fontSize: 10,
    fontWeight: "900",
    color: "#6b21a8",
  },
  badgePro: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#fef3c7",
    borderWidth: 1,
    borderColor: "#fde68a",
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 999,
  },
  badgeProText: {
    fontSize: 10,
    fontWeight: "900",
    color: "#92400e",
  },
  badgeBasic: {
    backgroundColor: "#f1f5f9",
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 999,
  },
  badgeBasicText: {
    fontSize: 10,
    fontWeight: "900",
    color: "#334155",
  },
  accountRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  accountCreditsStrong: {
    fontSize: 12,
    fontWeight: "900",
    color: "#0f172a",
  },
  errorCard: {
    backgroundColor: "#fef2f2",
    borderWidth: 1,
    borderColor: "#fecaca",
    borderRadius: 16,
    padding: 14,
    alignItems: "center",
    gap: 8,
  },
  errorText: {
    fontSize: 12.5,
    color: "#b91c1c",
    textAlign: "center",
  },
  retryBtn: {
    backgroundColor: "#ffffff",
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#fca5a5",
  },
  retryText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#b91c1c",
  },
  proCard: {
    backgroundColor: "#020617",
    borderRadius: 20,
    padding: 18,
    borderWidth: 2,
    borderColor: "rgba(251, 191, 36, 0.72)",
    gap: 14,
    shadowColor: "#f59e0b",
    shadowOpacity: 0.16,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  proTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  proPackPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  proPackPillText: {
    fontSize: 11,
    fontWeight: "900",
    color: "#020617",
    letterSpacing: 0.5,
  },
  mostPopularText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#fcd34d",
  },
  strikeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 2,
  },
  proStrike: {
    fontSize: 14,
    fontWeight: "700",
    color: "#94a3b8",
    textDecorationLine: "line-through",
  },
  offPill: {
    backgroundColor: "rgba(16, 185, 129, 0.16)",
    borderWidth: 1,
    borderColor: "rgba(52, 211, 153, 0.35)",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  offPillText: {
    fontSize: 10,
    fontWeight: "900",
    color: "#6ee7b7",
  },
  proPriceRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 7,
  },
  proMainPrice: {
    fontSize: 32,
    fontWeight: "900",
    color: "#ffffff",
    letterSpacing: -0.6,
  },
  proGstSuffix: {
    fontSize: 12,
    fontWeight: "700",
    color: "#cbd5e1",
  },
  proDesc: {
    marginTop: 4,
    fontSize: 12,
    lineHeight: 17,
    color: "#cbd5e1",
  },
  featuresList: {
    gap: 9,
  },
  featureRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 9,
  },
  proCheckWrap: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: "rgba(251, 191, 36, 0.2)",
    borderWidth: 1,
    borderColor: "rgba(251, 191, 36, 0.45)",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  proFeatureText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    color: "#e2e8f0",
    fontWeight: "500",
  },
  proCtaBlock: {
    gap: 7,
    marginTop: 2,
  },
  buyBtnWrap: {
    borderRadius: 13,
    overflow: "hidden",
  },
  buyBtnGradient: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    paddingVertical: 13,
    paddingHorizontal: 14,
  },
  checkoutPausedBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    backgroundColor: "#fffbeb",
    borderWidth: 1,
    borderColor: "#fde68a",
    borderRadius: 13,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  checkoutPausedText: {
    flex: 1,
    fontSize: 11,
    lineHeight: 16,
    color: "#92400e",
    fontWeight: "600",
  },
  buyBtnText: {
    fontSize: 13,
    fontWeight: "900",
    color: "#ffffff",
  },
  proGstTotal: {
    fontSize: 11,
    fontWeight: "600",
    color: "#cbd5e1",
    textAlign: "center",
  },
  razorpayTrustRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
  },
  razorpayTrustText: {
    fontSize: 10.5,
    color: "#94a3b8",
    fontWeight: "500",
  },
  basicCard: {
    borderRadius: 20,
    padding: 18,
    paddingTop: 20,
    borderWidth: 2,
    borderColor: "rgba(233, 213, 255, 0.9)",
    gap: 14,
    overflow: "hidden",
    position: "relative",
  },
  basicTopStripe: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 5,
  },
  basicHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  basicPill: {
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    borderWidth: 1,
    borderColor: "#e9d5ff",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  basicPillText: {
    fontSize: 11,
    fontWeight: "900",
    color: "#7c3aed",
    letterSpacing: 0.4,
  },
  freeForeverText: {
    fontSize: 11.5,
    fontWeight: "700",
    color: "#9333ea",
  },
  basicPriceRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 5,
  },
  basicPrice: {
    fontSize: 30,
    fontWeight: "900",
    color: "#020617",
  },
  basicSuffix: {
    fontSize: 12,
    fontWeight: "600",
    color: "#64748b",
  },
  basicDesc: {
    marginTop: 4,
    fontSize: 12,
    color: "#475569",
    lineHeight: 17,
  },
  basicCheckWrap: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: "#f3e8ff",
    borderWidth: 1,
    borderColor: "#e9d5ff",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  basicFeatureText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: "600",
    color: "#334155",
  },
  basicBtn: {
    backgroundColor: "#0f172a",
    borderRadius: 13,
    paddingVertical: 13,
    alignItems: "center",
  },
  basicBtnText: {
    fontSize: 12.5,
    fontWeight: "800",
    color: "#ffffff",
  },
  inviteBanner: {
    borderWidth: 1,
    borderColor: "rgba(167, 243, 208, 0.9)",
    borderRadius: 18,
    padding: 15,
    gap: 12,
  },
  inviteTopRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 11,
  },
  inviteIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "#059669",
    alignItems: "center",
    justifyContent: "center",
  },
  inviteCopy: {
    flex: 1,
    gap: 2,
  },
  inviteTitle: {
    fontSize: 13.5,
    fontWeight: "900",
    color: "#020617",
  },
  inviteSub: {
    fontSize: 11.5,
    lineHeight: 16.5,
    color: "#475569",
  },
  inviteBoldGreen: {
    fontWeight: "800",
    color: "#065f46",
  },
  inviteActions: {
    flexDirection: "row",
    gap: 8,
  },
  invitePrimaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#020617",
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
  },
  invitePrimaryBtnText: {
    fontSize: 12,
    fontWeight: "900",
    color: "#ffffff",
  },
  inviteCodeBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#c7d2fe",
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderRadius: 12,
  },
  inviteCodeBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#4338ca",
  },
  supportCard: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 18,
    padding: 15,
    gap: 8,
  },
  supportTitle: {
    fontSize: 13,
    fontWeight: "900",
    color: "#020617",
  },
  supportSub: {
    fontSize: 11.5,
    lineHeight: 17,
    color: "#64748b",
  },
  refundLink: {
    fontWeight: "700",
    color: "#7c3aed",
  },
  supportActions: {
    flexDirection: "row",
    gap: 8,
    marginTop: 4,
  },
  supportWaBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#ecfdf5",
    borderWidth: 1,
    borderColor: "#a7f3d0",
    borderRadius: 12,
    paddingVertical: 10,
  },
  supportWaText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#065f46",
  },
  supportMailBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 12,
    paddingVertical: 10,
  },
  supportMailText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#334155",
  },
  receiptsSection: {
    gap: 10,
  },
  receiptsHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  receiptsTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  receiptsTitle: {
    fontSize: 13.5,
    fontWeight: "900",
    color: "#0f172a",
  },
  ordersCountText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#94a3b8",
  },
  receiptsList: {
    gap: 10,
  },
  receiptCard: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 16,
    padding: 14,
    gap: 10,
  },
  receiptTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 8,
  },
  receiptAmountRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  receiptAmount: {
    fontSize: 16,
    fontWeight: "900",
    color: "#020617",
  },
  creditEarnedPill: {
    backgroundColor: "#ecfdf5",
    borderWidth: 1,
    borderColor: "#a7f3d0",
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 999,
  },
  creditEarnedText: {
    fontSize: 10,
    fontWeight: "800",
    color: "#047857",
  },
  receiptDate: {
    fontSize: 11,
    color: "#94a3b8",
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
  statusPaid: {
    backgroundColor: "#ecfdf5",
    borderColor: "#a7f3d0",
  },
  statusFailed: {
    backgroundColor: "#fef2f2",
    borderColor: "#fecaca",
  },
  statusPending: {
    backgroundColor: "#f1f5f9",
    borderColor: "#e2e8f0",
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: "700",
    textTransform: "capitalize",
  },
  statusPaidText: {
    color: "#047857",
  },
  statusFailedText: {
    color: "#b91c1c",
  },
  statusPendingText: {
    color: "#475569",
  },
  orderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: "#f1f5f9",
  },
  orderLabel: {
    fontSize: 9,
    fontWeight: "800",
    color: "#94a3b8",
    letterSpacing: 0.6,
  },
  orderIdText: {
    fontSize: 11,
    color: "#334155",
    fontFamily: "monospace",
  },
  copyOrderBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
  },
  copyOrderBtnDone: {
    backgroundColor: "#ecfdf5",
    borderColor: "#a7f3d0",
  },
  copyOrderText: {
    fontSize: 10.5,
    fontWeight: "700",
    color: "#475569",
  },
  pressed: {
    opacity: 0.9,
    transform: [{ scale: 0.985 }],
  },
});
