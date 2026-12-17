import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import RazorpayCheckout, {
  type RazorpayErrorResponse,
} from "react-native-razorpay";
import { router } from "expo-router";
import {
  ArrowRight,
  Check,
  Crown,
  Gift,
  Lock,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react-native";
import { useAuth } from "../context/AuthContext";
import {
  formatInrFromPaise,
  getBillingPlan,
  getPackPricingBreakdown,
  getProfile,
  createProOrder,
  verifyProPayment,
  type BillingPlanResponse,
  type ProfileResponse,
} from "../services/billing";
import {
  fetchFeedbackStatus,
  isFeedbackSuppressedLocally,
} from "../services/growth";
import { UpgradeFeedbackModal } from "./UpgradeFeedbackModal";

export type UpgradeReason = "PRO_TEMPLATE_REQUIRED" | "NO_CREDITS" | "TOPUP";

interface UpgradeProModalProps {
  isOpen: boolean;
  onClose: () => void;
  reason?: UpgradeReason;
  onSuccess?: (creditsAdded?: number) => void;
}

type CheckoutStage = "order" | "checkout" | "verification";

function getPaymentErrorMessage(
  error: unknown,
  stage: CheckoutStage,
): string {
  const value = error as (RazorpayErrorResponse & {
    message?: string;
    error?: { description?: string; reason?: string };
  }) | null;
  const text = [
    value?.description,
    value?.reason,
    value?.message,
    value?.error?.description,
    value?.error?.reason,
  ].filter(Boolean).join(" ").toLowerCase();

  if (
    text.includes("cancel") ||
    text.includes("dismiss") ||
    text.includes("closed by user")
  ) {
    return "Payment cancelled. No charge was made. You can retry safely.";
  }
  if (
    text.includes("network") ||
    text.includes("internet") ||
    text.includes("timeout") ||
    text.includes("connection") ||
    text.includes("failed to fetch")
  ) {
    return "Network error. Check your internet connection and try again.";
  }
  if (stage === "verification") {
    return "Payment verification failed. Contact support with your payment ID.";
  }
  if (stage === "checkout") {
    return "Could not open Razorpay Checkout. Try again.";
  }
  return "Could not create the payment order. Try again.";
}

export const UpgradeProModal: React.FC<UpgradeProModalProps> = ({
  isOpen,
  onClose,
  reason = "PRO_TEMPLATE_REQUIRED",
  onSuccess,
}) => {
  const { session, refreshProfile, openInviteModal } = useAuth();
  const [plan, setPlan] = useState<BillingPlanResponse | null>(null);
  const [profile, setProfile] = useState<ProfileResponse["profile"] | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [checkingOut, setCheckingOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successBalance, setSuccessBalance] = useState<{
    clean: number;
    watermarked: number;
  } | null>(null);

  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const [referralEnabled, setReferralEnabled] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [planRes, profileRes] = await Promise.all([
        getBillingPlan(),
        session ? getProfile().catch(() => null) : Promise.resolve(null),
      ]);
      setPlan(planRes);
      setProfile(profileRes?.profile ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load pricing.");
    } finally {
      setLoading(false);
    }
  }, [session]);

  useEffect(() => {
    if (isOpen) {
      setSuccessBalance(null);
      void loadData();
    }
  }, [isOpen, loadData]);

  const handleCloseWithFeedbackCheck = async () => {
    if (checkingOut) return;
    if (successBalance) {
      onClose();
      return;
    }
    onClose();

    if (!session) return;
    if (await isFeedbackSuppressedLocally()) return;

    try {
      const status = await fetchFeedbackStatus();
      setReferralEnabled(status.referralEnabled);
      if (status.enabled && !status.alreadySubmitted) {
        setTimeout(() => {
          setShowFeedbackModal(true);
        }, 250);
      }
    } catch {
      // Non-fatal
    }
  };

  const handleBuyPack = async () => {
    if (!session) {
      onClose();
      router.push("/(auth)/login");
      return;
    }

    if (!isCheckoutEnabled) {
      setError("Online payments are paused. Contact support for assistance.");
      return;
    }

    if (!plan?.razorpayConfigured) {
      Alert.alert(
        "Billing Setup Pending",
        "Online payment checkout is being configured. Contact support@clipstoreel.com if you need immediate Pro credits.",
      );
      return;
    }

    let stage: CheckoutStage = "order";
    setCheckingOut(true);
    setError(null);
    try {
      const order = await createProOrder(pack?.id || "pro");
      stage = "checkout";
      const payment = await RazorpayCheckout.open({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: "Clips to Reel",
        description: `${pack?.name || "Pro Pack"} purchase`,
        order_id: order.orderId,
        prefill: {
          name:
            session.user?.user_metadata?.full_name ||
            session.user?.user_metadata?.name ||
            undefined,
          email: session.user?.email || undefined,
        },
        theme: {
          color: "#7c3aed",
        },
      });

      stage = "verification";
      const verified = await verifyProPayment({
        razorpay_order_id: payment.razorpay_order_id,
        razorpay_payment_id: payment.razorpay_payment_id,
        razorpay_signature: payment.razorpay_signature,
      });
      if (!verified.ok) {
        throw new Error("Payment verification failed.");
      }

      await refreshProfile();
      await loadData();
      const prevCredits = profile?.clean_credits ?? 0;
      const creditsAdded = Math.max(
        0,
        verified.cleanCredits - prevCredits,
      );
      setSuccessBalance({
        clean: verified.cleanCredits,
        watermarked: verified.watermarkedCredits,
      });
      onSuccess?.(creditsAdded);
    } catch (err) {
      setError(getPaymentErrorMessage(err, stage));
    } finally {
      setCheckingOut(false);
    }
  };

  const pack = plan?.pack;
  const breakdown = pack ? getPackPricingBreakdown(pack) : null;
  const isCheckoutEnabled =
    plan?.proPackEnabled !== false && plan?.checkoutEnabled !== false;
  const isPro = Boolean(
    profile && profile.plan_tier && profile.plan_tier !== "basic",
  );
  const cleanCredits = profile?.clean_credits ?? 0;
  const watermarkedCredits = profile?.watermarked_credits ?? 0;

  const headline =
    successBalance
      ? "You're Now a Pro Creator!"
      : reason === "TOPUP" || isPro
      ? "Top Up Export Credits"
      : reason === "PRO_TEMPLATE_REQUIRED"
        ? "Unlock Pro Templates"
        : "Out of Export Credits";

  const subhead =
    successBalance
      ? "Your watermark-free exports and Pro features are ready."
      : reason === "TOPUP" || isPro
      ? "Add 10 more watermark-free Pro exports. Never expires."
      : reason === "PRO_TEMPLATE_REQUIRED"
        ? "Upgrade to Clips to Reel Pro to unlock all premium transitions, audio presets & clean MP4 exports."
        : "Get 10 clean 1080p HD MP4 exports + reset 5 watermarked backup credits.";

  return (
    <>
      <Modal
        visible={isOpen}
        transparent
        animationType="fade"
        onRequestClose={handleCloseWithFeedbackCheck}
      >
        <View style={styles.backdrop}>
          <View style={styles.card}>
            {/* Dark Premium Header */}
            <LinearGradient
              colors={["#0f172a", "#1e293b", "#18181b"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.header}
            >
              <View style={styles.headerTop}>
                <View style={styles.badge}>
                  <Sparkles size={12} color="#fbbf24" />
                  <Text style={styles.badgeText}>
                    {isPro || reason === "TOPUP"
                      ? "Credit Top-Up"
                      : "One-Time Pack • Never Expires"}
                  </Text>
                </View>
                <Pressable
                  onPress={handleCloseWithFeedbackCheck}
                  style={styles.closeBtn}
                  accessibilityLabel="Close upgrade modal"
                >
                  <X size={16} color="#cbd5e1" />
                </Pressable>
              </View>

              <View style={styles.titleRow}>
                <View style={styles.crownIconBox}>
                  <Crown size={20} color="#fbbf24" />
                </View>
                <Text style={styles.headerTitle}>{headline}</Text>
              </View>
              <Text style={styles.headerSubtitle}>{subhead}</Text>
            </LinearGradient>

            <ScrollView
              contentContainerStyle={styles.body}
              showsVerticalScrollIndicator={false}
            >
              {successBalance ? (
                <View style={styles.successWrap}>
                  <View style={styles.successIcon}>
                    <Crown size={30} color="#0f172a" fill="#0f172a" />
                  </View>
                  <Text style={styles.successTitle}>
                    {pack?.name || "Pro Pack"} Activated!
                  </Text>
                  <Text style={styles.successText}>
                    Your balance is now{" "}
                    <Text style={styles.successClean}>
                      {successBalance.clean} watermark-free exports
                    </Text>
                    {" "}+{" "}
                    <Text style={styles.successWatermarked}>
                      {successBalance.watermarked} bonus watermarked exports
                    </Text>
                    .
                  </Text>
                  <Pressable
                    onPress={onClose}
                    style={({ pressed }) => [
                      styles.successButton,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text style={styles.successButtonText}>Continue</Text>
                  </Pressable>
                </View>
              ) : loading ? (
                <View style={styles.loadingWrap}>
                  <ActivityIndicator size="large" color="#f59e0b" />
                  <Text style={styles.loadingText}>Loading pack details...</Text>
                </View>
              ) : error && !pack ? (
                <View style={styles.errorBox}>
                  <Text style={styles.errorText}>{error}</Text>
                  <Pressable onPress={loadData} style={styles.retryBtn}>
                    <Text style={styles.retryBtnText}>Retry</Text>
                  </Pressable>
                </View>
              ) : pack && breakdown ? (
                <>
                  {!isCheckoutEnabled && (
                    <View style={styles.pausedBox}>
                      <Sparkles size={16} color="#7c3aed" />
                      <Text style={styles.pausedText}>
                        Pro Pack online payments are paused right now. Contact
                        support if you need extra credits.
                      </Text>
                    </View>
                  )}

                  {isCheckoutEnabled && !plan?.razorpayConfigured && (
                    <View style={styles.setupBox}>
                      <Sparkles size={16} color="#d97706" />
                      <Text style={styles.setupText}>
                        Online payment checkout is being configured. Contact
                        support if you need immediate Pro credits.
                      </Text>
                    </View>
                  )}

                  {/* Pricing Card */}
                  <View style={styles.priceCard}>
                    {breakdown.hasStrikeOff && (
                      <View style={styles.discountBadge}>
                        <Text style={styles.discountBadgeText}>
                          {breakdown.discountPercent}% OFF
                        </Text>
                      </View>
                    )}

                    <Text style={styles.packLabel}>{pack.name}</Text>

                    <View style={styles.priceRow}>
                      {breakdown.hasStrikeOff && (
                        <Text style={styles.strikePrice}>
                          ₹{formatInrFromPaise(breakdown.originalPaise)}
                        </Text>
                      )}
                      <Text style={styles.mainPrice}>
                        ₹{formatInrFromPaise(breakdown.basePaise)}
                      </Text>
                      <Text style={styles.priceSuffix}>one-time</Text>
                    </View>

                    {breakdown.hasGst ? (
                      <Text style={styles.gstNote}>
                        + ₹{formatInrFromPaise(breakdown.gstPaise, true)} (
                        {breakdown.gstPercent}% GST) • Total ₹
                        {formatInrFromPaise(breakdown.totalPaise, true)}
                      </Text>
                    ) : (
                      <Text style={styles.gstNote}>
                        Instant activation • No recurring subscription
                      </Text>
                    )}
                  </View>

                  {/* Current Balance Strip if signed in */}
                  {session && profile && (
                    <View style={styles.balanceStrip}>
                      <Text style={styles.balanceLabel}>Current balance:</Text>
                      <View style={styles.balancePills}>
                        <View style={styles.cleanPill}>
                          <Text style={styles.cleanPillText}>
                            {cleanCredits} clean
                          </Text>
                        </View>
                        <View style={styles.wmPill}>
                          <Text style={styles.wmPillText}>
                            {watermarkedCredits} backup
                          </Text>
                        </View>
                      </View>
                    </View>
                  )}

                  {/* Checklist */}
                  <View style={styles.checklist}>
                    <View style={styles.checkRow}>
                      <View style={styles.checkIconWrap}>
                        <Check size={12} color="#059669" />
                      </View>
                      <Text style={styles.checkText}>
                        <Text style={styles.checkBold}>
                          +{pack.cleanCreditsAdded} Clean MP4 Export Credits
                        </Text>{" "}
                        (zero watermark!)
                      </Text>
                    </View>

                    <View style={styles.checkRow}>
                      <View style={styles.checkIconWrap}>
                        <Check size={12} color="#059669" />
                      </View>
                      <Text style={styles.checkText}>
                        Resets{" "}
                        <Text style={styles.checkBold}>
                          {pack.watermarkedCreditsReset} Watermarked Backup Credits
                        </Text>
                      </Text>
                    </View>

                    <View style={styles.checkRow}>
                      <View style={styles.checkIconWrap}>
                        <Check size={12} color="#059669" />
                      </View>
                      <Text style={styles.checkText}>
                        Unlocks <Text style={styles.checkBold}>all Pro templates</Text>{" "}
                        & Full HD 1080p export
                      </Text>
                    </View>

                    <View style={styles.checkRow}>
                      <View style={styles.checkIconWrap}>
                        <Check size={12} color="#059669" />
                      </View>
                      <Text style={styles.checkText}>
                        Save up to{" "}
                        <Text style={styles.checkBold}>
                          {pack.draftSlots} cloud project drafts
                        </Text>{" "}
                        & Saved Brand Outro
                      </Text>
                    </View>
                  </View>

                  {error && (
                    <View style={styles.inlineError}>
                      <Text style={styles.inlineErrorText}>{error}</Text>
                    </View>
                  )}

                  {/* CTA Button */}
                  {isCheckoutEnabled ? (
                    <Pressable
                      onPress={handleBuyPack}
                      disabled={
                        checkingOut || !plan?.razorpayConfigured
                      }
                      style={({ pressed }) => [
                        styles.ctaWrap,
                        pressed && styles.pressed,
                        (checkingOut || !plan?.razorpayConfigured) &&
                          styles.disabled,
                      ]}
                    >
                      <LinearGradient
                        colors={["#f59e0b", "#ea580c"]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={styles.ctaGradient}
                      >
                        {checkingOut ? (
                          <ActivityIndicator size="small" color="#ffffff" />
                        ) : (
                          <>
                            <Crown size={17} color="#ffffff" />
                            <Text style={styles.ctaText}>
                              {!session
                                ? "Sign In to Upgrade"
                                : `Unlock Pro — ₹${formatInrFromPaise(breakdown.totalPaise)}`}
                            </Text>
                            <ArrowRight size={16} color="#ffffff" />
                          </>
                        )}
                      </LinearGradient>
                    </Pressable>
                  ) : (
                    <Pressable
                      onPress={onClose}
                      style={({ pressed }) => [
                        styles.pausedButton,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text style={styles.pausedButtonText}>Got It</Text>
                    </Pressable>
                  )}

                  {/* Invite option */}
                  {session && (
                    <Pressable
                      onPress={() => {
                        onClose();
                        openInviteModal();
                      }}
                      style={styles.inviteLink}
                    >
                      <Gift size={14} color="#059669" />
                      <Text style={styles.inviteLinkText}>
                        Or invite a friend & earn +3 clean credits free
                      </Text>
                    </Pressable>
                  )}

                  {/* Footer trust */}
                  <View style={styles.trustRow}>
                    <ShieldCheck size={13} color="#10b981" />
                    <Text style={styles.trustText}>
                      Secured via Razorpay • UPI, Cards & Netbanking
                    </Text>
                    <Lock size={11} color="#a1a1aa" />
                  </View>
                </>
              ) : null}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <UpgradeFeedbackModal
        isOpen={showFeedbackModal}
        onClose={() => setShowFeedbackModal(false)}
        triggerSource="upgrade_modal_close"
        referralEnabled={referralEnabled}
        onOpenInviteModal={openInviteModal}
      />
    </>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(9, 9, 11, 0.76)",
    justifyContent: "center",
    alignItems: "center",
    padding: 16,
  },
  card: {
    width: "100%",
    maxWidth: 420,
    maxHeight: "90%",
    backgroundColor: "#ffffff",
    borderRadius: 24,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#e4e4e7",
    shadowColor: "#000000",
    shadowOpacity: 0.25,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 16,
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 18,
  },
  headerTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.15)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  badgeText: {
    fontSize: 10.5,
    fontWeight: "700",
    color: "#fde68a",
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    alignItems: "center",
    justifyContent: "center",
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  crownIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: "rgba(245, 158, 11, 0.18)",
    borderWidth: 1,
    borderColor: "rgba(251, 191, 36, 0.35)",
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    flex: 1,
    fontSize: 19,
    fontWeight: "800",
    color: "#ffffff",
  },
  headerSubtitle: {
    marginTop: 6,
    fontSize: 12.5,
    lineHeight: 18,
    color: "#cbd5e1",
  },
  body: {
    padding: 20,
    gap: 14,
  },
  successWrap: {
    alignItems: "center",
    paddingVertical: 20,
    gap: 12,
  },
  successIcon: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: "#fbbf24",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#fde68a",
  },
  successTitle: {
    fontSize: 20,
    fontWeight: "900",
    color: "#0f172a",
    textAlign: "center",
  },
  successText: {
    fontSize: 13,
    lineHeight: 19,
    color: "#475569",
    textAlign: "center",
  },
  successClean: {
    color: "#047857",
    fontWeight: "800",
  },
  successWatermarked: {
    color: "#b45309",
    fontWeight: "800",
  },
  successButton: {
    marginTop: 4,
    width: "100%",
    backgroundColor: "#0f172a",
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
  },
  successButtonText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "800",
  },
  pausedBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    backgroundColor: "#f5f3ff",
    borderWidth: 1,
    borderColor: "#ddd6fe",
    borderRadius: 12,
    padding: 12,
  },
  pausedText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    color: "#5b21b6",
    fontWeight: "600",
  },
  setupBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    backgroundColor: "#fffbeb",
    borderWidth: 1,
    borderColor: "#fde68a",
    borderRadius: 12,
    padding: 12,
  },
  setupText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    color: "#92400e",
    fontWeight: "600",
  },
  pausedButton: {
    backgroundColor: "#0f172a",
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
  },
  pausedButtonText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "800",
  },
  loadingWrap: {
    paddingVertical: 32,
    alignItems: "center",
    gap: 10,
  },
  loadingText: {
    fontSize: 12.5,
    color: "#71717a",
    fontWeight: "500",
  },
  errorBox: {
    padding: 14,
    borderRadius: 14,
    backgroundColor: "#fef2f2",
    borderWidth: 1,
    borderColor: "#fecaca",
    alignItems: "center",
    gap: 10,
  },
  errorText: {
    fontSize: 12.5,
    color: "#b91c1c",
    textAlign: "center",
  },
  retryBtn: {
    backgroundColor: "#ffffff",
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#fca5a5",
  },
  retryBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#b91c1c",
  },
  priceCard: {
    backgroundColor: "#fafafa",
    borderWidth: 1,
    borderColor: "#e4e4e7",
    borderRadius: 18,
    padding: 16,
    position: "relative",
  },
  discountBadge: {
    position: "absolute",
    top: 14,
    right: 14,
    backgroundColor: "#10b981",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  discountBadgeText: {
    fontSize: 10,
    fontWeight: "800",
    color: "#ffffff",
  },
  packLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: "#6366f1",
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  priceRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 8,
    marginTop: 4,
  },
  strikePrice: {
    fontSize: 16,
    fontWeight: "600",
    color: "#a1a1aa",
    textDecorationLine: "line-through",
  },
  mainPrice: {
    fontSize: 32,
    fontWeight: "900",
    color: "#0f172a",
    letterSpacing: -0.5,
  },
  priceSuffix: {
    fontSize: 12.5,
    fontWeight: "600",
    color: "#64748b",
  },
  gstNote: {
    marginTop: 4,
    fontSize: 11.5,
    color: "#71717a",
    fontWeight: "500",
  },
  balanceStrip: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  balanceLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#475569",
  },
  balancePills: {
    flexDirection: "row",
    gap: 6,
  },
  cleanPill: {
    backgroundColor: "#ecfdf5",
    borderWidth: 1,
    borderColor: "#a7f3d0",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  cleanPillText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#047857",
  },
  wmPill: {
    backgroundColor: "#f1f5f9",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  wmPillText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#475569",
  },
  checklist: {
    gap: 10,
  },
  checkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  checkIconWrap: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: "#d1fae5",
    alignItems: "center",
    justifyContent: "center",
  },
  checkText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 18,
    color: "#3f3f46",
  },
  checkBold: {
    fontWeight: "700",
    color: "#18181b",
  },
  inlineError: {
    backgroundColor: "#fef2f2",
    borderWidth: 1,
    borderColor: "#fecaca",
    borderRadius: 10,
    padding: 10,
  },
  inlineErrorText: {
    fontSize: 12,
    color: "#b91c1c",
  },
  ctaWrap: {
    borderRadius: 14,
    overflow: "hidden",
    shadowColor: "#ea580c",
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  ctaGradient: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  ctaText: {
    fontSize: 14.5,
    fontWeight: "800",
    color: "#ffffff",
  },
  inviteLink: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 6,
  },
  inviteLinkText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#059669",
  },
  trustRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: "#f4f4f5",
  },
  trustText: {
    fontSize: 11,
    color: "#71717a",
    fontWeight: "500",
  },
  pressed: {
    opacity: 0.9,
    transform: [{ scale: 0.985 }],
  },
  disabled: {
    opacity: 0.6,
  },
});
