import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Gift,
  PartyPopper,
  Sparkles,
  Ticket,
  X,
} from "lucide-react-native";
import { useAuth } from "../context/AuthContext";
import {
  normalizeReferralCode,
  savePendingReferralCode,
  validateReferralCode,
} from "../services/growth";

interface ReferralEntryModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialCode?: string;
}

export const ReferralEntryModal: React.FC<ReferralEntryModalProps> = ({
  isOpen,
  onClose,
  initialCode = "",
}) => {
  const { session, claimAndCelebrateReferral } = useAuth();
  const [code, setCode] = useState(initialCode);
  const [validating, setValidating] = useState(false);
  const [validatedName, setValidatedName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setCode(initialCode);
      setValidatedName(null);
      setError(null);
    }
  }, [isOpen, initialCode]);

  useEffect(() => {
    if (!isOpen) return;
    const cleaned = normalizeReferralCode(code);
    if (cleaned.length < 4) {
      setValidatedName(null);
      setError(null);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setValidating(true);
      try {
        const res = await validateReferralCode(cleaned);
        if (cancelled) return;
        if (!res.enabled) {
          setValidatedName(null);
          setError("Referrals are currently paused.");
        } else if (res.valid) {
          setValidatedName(res.referrerFirstName || "Your friend");
          setError(null);
        } else {
          setValidatedName(null);
          setError("Referral code not found. Double-check spelling.");
        }
      } catch {
        if (!cancelled) {
          setValidatedName(null);
        }
      } finally {
        if (!cancelled) setValidating(false);
      }
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [code, isOpen]);

  const handleSubmit = async () => {
    const cleaned = normalizeReferralCode(code);
    if (cleaned.length < 4) {
      setError("Please enter a valid referral code.");
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const check = await validateReferralCode(cleaned);
      if (!check.valid) {
        setError("That referral code wasn't found.");
        setSubmitting(false);
        return;
      }

      if (session) {
        const res = await claimAndCelebrateReferral(cleaned);
        if (res.claimed) {
          onClose();
        } else {
          setError(
            res.reason ||
              "Could not claim this code (you may have already used one or entered your own code).",
          );
        }
      } else {
        await savePendingReferralCode(cleaned);
        onClose();
        router.push("/(auth)/register");
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to verify referral code.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      visible={isOpen}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.entryCard}>
          <LinearGradient
            colors={["#0f172a", "#1e293b", "#18181b"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.entryHeader}
          >
            <View style={styles.headerTop}>
              <View style={styles.headerBadge}>
                <Ticket size={12} color="#34d399" />
                <Text style={styles.headerBadgeText}>Referral Code</Text>
              </View>
              <Pressable onPress={onClose} style={styles.closeBtn}>
                <X size={16} color="#cbd5e1" />
              </Pressable>
            </View>
            <Text style={styles.entryTitle}>Have an invite code?</Text>
            <Text style={styles.entrySubtitle}>
              Your friend gets +1 free watermark-free export when you join
              using their code.
            </Text>
          </LinearGradient>

          <View style={styles.entryBody}>
            <Text style={styles.inputLabel}>Enter Friend's Code</Text>
            <View style={styles.inputWrap}>
              <TextInput
                value={code}
                onChangeText={(txt) => setCode(normalizeReferralCode(txt))}
                placeholder="e.g. CLIP7A2F"
                placeholderTextColor="#a1a1aa"
                autoCapitalize="characters"
                autoCorrect={false}
                maxLength={20}
                style={styles.codeInput}
              />
              {validating && (
                <ActivityIndicator
                  size="small"
                  color="#10b981"
                  style={styles.inputSpinner}
                />
              )}
            </View>

            {validatedName && !error && (
              <View style={styles.validBanner}>
                <CheckCircle2 size={15} color="#059669" />
                <Text style={styles.validText}>
                  <Text style={styles.validBold}>{validatedName}</Text> will
                  receive +1 free clean export when you join.
                </Text>
              </View>
            )}

            {error && (
              <View style={styles.errorBanner}>
                <AlertCircle size={15} color="#dc2626" />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            <Pressable
              onPress={handleSubmit}
              disabled={submitting || normalizeReferralCode(code).length < 4}
              style={({ pressed }) => [
                styles.ctaWrap,
                pressed && styles.pressed,
                (submitting || normalizeReferralCode(code).length < 4) &&
                  styles.disabled,
              ]}
            >
              <LinearGradient
                colors={["#059669", "#10b981"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.ctaGradient}
              >
                {submitting ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <>
                    <Gift size={16} color="#ffffff" />
                    <Text style={styles.ctaText}>
                      {session
                        ? "Apply Referral Code"
                        : "Continue & Sign Up Free"}
                    </Text>
                    <ArrowRight size={15} color="#ffffff" />
                  </>
                )}
              </LinearGradient>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
};

interface ReferralCelebrationModalProps {
  isOpen: boolean;
  onClose: () => void;
  referrerFirstName: string;
  rewarded: boolean;
}

export const ReferralCelebrationModal: React.FC<
  ReferralCelebrationModalProps
> = ({ isOpen, onClose, referrerFirstName, rewarded }) => {
  return (
    <Modal
      visible={isOpen}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <LinearGradient
          colors={["#ecfdf5", "#ffffff", "#f0fdf4"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.celebrateCard}
        >
          <View style={styles.celebrateTopRow}>
            <View style={styles.celebrateBadge}>
              <Sparkles size={12} color="#059669" />
              <Text style={styles.celebrateBadgeText}>REFERRAL UNLOCKED</Text>
            </View>
          </View>

          <LinearGradient
            colors={["#10b981", "#059669"]}
            style={styles.celebrateIconCircle}
          >
            <PartyPopper size={30} color="#ffffff" />
          </LinearGradient>

          <Text style={styles.celebrateTitle}>
            {rewarded ? "Your friend got +1 free export!" : "Referral linked!"}
          </Text>
          <Text style={styles.celebrateSubtitle}>
            {rewarded ? (
              <>
                Thanks for joining with{" "}
                <Text style={styles.validBold}>{referrerFirstName}</Text>&apos;s
                invite — they received +1 free watermark-free export.
              </>
            ) : (
              <>
                Your account is linked to{" "}
                <Text style={styles.validBold}>{referrerFirstName}</Text>&apos;s
                invite.
              </>
            )}
          </Text>

          <Pressable
            onPress={onClose}
            style={({ pressed }) => [styles.ctaWrap, pressed && styles.pressed]}
          >
            <LinearGradient
              colors={["#059669", "#047857"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.ctaGradient}
            >
              <Text style={styles.ctaText}>Awesome, Start Creating!</Text>
            </LinearGradient>
          </Pressable>
        </LinearGradient>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(9, 9, 11, 0.72)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  entryCard: {
    width: "100%",
    maxWidth: 400,
    backgroundColor: "#ffffff",
    borderRadius: 24,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#e4e4e7",
  },
  entryHeader: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 18,
  },
  headerTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  headerBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(16, 185, 129, 0.16)",
    borderWidth: 1,
    borderColor: "rgba(52, 211, 153, 0.35)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  headerBadgeText: {
    fontSize: 10.5,
    fontWeight: "700",
    color: "#6ee7b7",
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    alignItems: "center",
    justifyContent: "center",
  },
  entryTitle: {
    fontSize: 19,
    fontWeight: "800",
    color: "#ffffff",
  },
  entrySubtitle: {
    marginTop: 4,
    fontSize: 12.5,
    lineHeight: 18,
    color: "#cbd5e1",
  },
  entryBody: {
    padding: 20,
    gap: 12,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: "#3f3f46",
  },
  inputWrap: {
    position: "relative",
    justifyContent: "center",
  },
  codeInput: {
    backgroundColor: "#f4f4f5",
    borderWidth: 1.5,
    borderColor: "#d4d4d8",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    fontWeight: "800",
    letterSpacing: 1.5,
    color: "#09090b",
  },
  inputSpinner: {
    position: "absolute",
    right: 14,
  },
  validBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#ecfdf5",
    borderWidth: 1,
    borderColor: "#a7f3d0",
    borderRadius: 12,
    padding: 10,
  },
  validText: {
    flex: 1,
    fontSize: 12,
    color: "#065f46",
    lineHeight: 17,
  },
  validBold: {
    fontWeight: "800",
    color: "#064e3b",
  },
  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#fef2f2",
    borderWidth: 1,
    borderColor: "#fecaca",
    borderRadius: 12,
    padding: 10,
  },
  errorText: {
    flex: 1,
    fontSize: 12,
    color: "#b91c1c",
  },
  ctaWrap: {
    width: "100%",
    borderRadius: 14,
    overflow: "hidden",
    marginTop: 4,
  },
  ctaGradient: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 13.5,
    paddingHorizontal: 16,
  },
  ctaText: {
    fontSize: 14,
    fontWeight: "800",
    color: "#ffffff",
  },
  celebrateCard: {
    width: "100%",
    maxWidth: 360,
    borderRadius: 26,
    padding: 24,
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: "#a7f3d0",
    gap: 12,
  },
  celebrateTopRow: {
    alignItems: "center",
  },
  celebrateBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#d1fae5",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  celebrateBadgeText: {
    fontSize: 10,
    fontWeight: "800",
    color: "#047857",
    letterSpacing: 0.8,
  },
  celebrateIconCircle: {
    width: 68,
    height: 68,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  celebrateTitle: {
    fontSize: 22,
    fontWeight: "900",
    color: "#064e3b",
    textAlign: "center",
  },
  celebrateSubtitle: {
    fontSize: 13,
    lineHeight: 19,
    color: "#3f3f46",
    textAlign: "center",
  },
  pressed: {
    opacity: 0.9,
    transform: [{ scale: 0.985 }],
  },
  disabled: {
    opacity: 0.5,
  },
});
