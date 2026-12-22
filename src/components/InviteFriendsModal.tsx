import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import {
  AlertCircle,
  Check,
  Copy,
  Gift,
  MessageCircle,
  Sparkles,
  Ticket,
  Users,
  X,
} from "lucide-react-native";
import { useAuth } from "../context/AuthContext";
import {
  fetchMyReferralInfo,
  normalizeReferralCode,
  type ReferralMeResponse,
} from "../services/growth";
import { copyOrShareText } from "../utils/clipboard";

interface InviteFriendsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const InviteFriendsModal: React.FC<InviteFriendsModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { user, refreshProfile, claimAndCelebrateReferral } = useAuth();
  const [info, setInfo] = useState<ReferralMeResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<"link" | "code" | null>(null);

  const [friendCode, setFriendCode] = useState("");
  const [claimingCode, setClaimingCode] = useState(false);
  const [claimErr, setClaimErr] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !user) return;
    let active = true;
    setLoading(true);
    setErrorMsg(null);
    setClaimErr(null);
    void refreshProfile();

    fetchMyReferralInfo()
      .then((res) => {
        if (active) setInfo(res);
      })
      .catch((err) => {
        if (active) {
          setErrorMsg(
            err instanceof Error
              ? err.message
              : "Could not load your invite link.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, refreshProfile, user]);

  const webOrigin = (
    process.env.EXPO_PUBLIC_WEB_URL || "https://www.clipstoreel.com"
  ).replace(/\/$/, "");
  const inviteUrl = info?.referralCode
    ? `${webOrigin}/?ref=${info.referralCode}`
    : "";

  const handleCopy = async (text: string, key: "link" | "code") => {
    const ok = await copyOrShareText(
      text,
      key === "code" ? "Referral Code" : "Invite Link",
    );
    if (ok) {
      setCopiedKey(key);
      setTimeout(() => {
        setCopiedKey((curr) => (curr === key ? null : curr));
      }, 2000);
    }
  };

  const handleClaimFriendCode = async () => {
    const cleaned = normalizeReferralCode(friendCode);
    if (cleaned.length < 4 || claimingCode) return;

    setClaimingCode(true);
    setClaimErr(null);
    const res = await claimAndCelebrateReferral(cleaned);
    setClaimingCode(false);

    if (res.claimed) {
      setFriendCode("");
      onClose();
      return;
    }

    const msgMap: Record<string, string> = {
      self_referral: "You can't use your own referral code.",
      already_claimed: "You have already applied a referral code.",
      not_new_user: "Referral codes can only be applied on new accounts.",
      invalid_code: "Referral code not found. Double-check and try again.",
      disabled: "Referrals are currently paused.",
    };
    setClaimErr(
      msgMap[res.reason || ""] || "Could not apply this referral code.",
    );
  };

  const progressPct =
    info && info.maxCredits > 0
      ? Math.min(100, Math.round((info.creditsEarned / info.maxCredits) * 100))
      : 0;

  return (
    <Modal
      visible={isOpen}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable onPress={(e) => e.stopPropagation()} style={styles.card}>
          <ScrollView showsVerticalScrollIndicator={false}>
            <LinearGradient
              colors={["#6d28d9", "#4338ca", "#020617"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.header}
            >
              <Pressable onPress={onClose} style={styles.closeBtn}>
                <X size={16} color="#FFFFFF" />
              </Pressable>

              <View style={styles.badge}>
                <Gift size={11} color="#a7f3d0" />
                <Text style={styles.badgeText}>
                  Free Watermark-Free Exports
                </Text>
              </View>

              <Text style={styles.title}>
                Refer a Friend, Get +1 Clean Export
              </Text>
              <Text style={styles.subtitle}>
                Share your invite link or code. When a new friend signs in using
                your referral code, you immediately get{" "}
                <Text style={styles.boldWhite}>+1 watermark-free export</Text>{" "}
                for Free templates.
              </Text>
            </LinearGradient>

            <View style={styles.body}>
              {!user ? (
                <View style={styles.guestBox}>
                  <Text style={styles.guestCopy}>
                    Sign in with Google to get your personal referral code and
                    earn up to 5 free watermark-free exports.
                  </Text>
                  <Pressable
                    onPress={() => {
                      onClose();
                      router.push("/(auth)/login");
                    }}
                    style={styles.signInBtn}
                  >
                    <Text style={styles.signInBtnText}>
                      Sign In with Google
                    </Text>
                  </Pressable>
                </View>
              ) : loading ? (
                <View style={styles.loadingBox}>
                  <ActivityIndicator size="large" color="#7c3aed" />
                  <Text style={styles.loadingText}>
                    Loading your referral code...
                  </Text>
                </View>
              ) : errorMsg ? (
                <View style={styles.errorBox}>
                  <Text style={styles.errorText}>{errorMsg}</Text>
                </View>
              ) : info && !info.enabled ? (
                <View style={styles.pausedBox}>
                  <Text style={styles.pausedText}>
                    The referral program is currently paused. Check back soon!
                  </Text>
                </View>
              ) : info ? (
                <>
                  {/* Progress Bar */}
                  <View style={styles.progressCard}>
                    <View style={styles.progressTopRow}>
                      <View style={styles.progressLeft}>
                        <Sparkles size={13} color="#f59e0b" />
                        <Text style={styles.progressTitle}>
                          Free Clean Credits Earned
                        </Text>
                      </View>
                      <Text style={styles.progressRatio}>
                        {info.creditsEarned} / {info.maxCredits}
                      </Text>
                    </View>

                    <View style={styles.progressTrack}>
                      <LinearGradient
                        colors={["#10b981", "#2dd4bf"]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={[
                          styles.progressFill,
                          { width: `${progressPct}%` },
                        ]}
                      />
                    </View>

                    <View style={styles.progressBottomRow}>
                      <View style={styles.joinedRow}>
                        <Users size={11} color="#7c3aed" />
                        <Text style={styles.progressSub}>
                          {info.totalInvited} friend
                          {info.totalInvited === 1 ? "" : "s"} joined
                        </Text>
                      </View>
                      <Text style={styles.progressSub}>
                        {info.remainingCap > 0
                          ? `${info.remainingCap} more available`
                          : "Max bonus reached"}
                      </Text>
                    </View>
                  </View>

                  {/* Standalone Code Pill */}
                  <View style={styles.codeCard}>
                    <View>
                      <Text style={styles.codeLabel}>YOUR REFERRAL CODE</Text>
                      <Text style={styles.codeValue}>{info.referralCode}</Text>
                    </View>
                    <Pressable
                      onPress={() => handleCopy(info.referralCode, "code")}
                      style={[
                        styles.copyCodeBtn,
                        copiedKey === "code" && styles.copiedBtn,
                      ]}
                    >
                      {copiedKey === "code" ? (
                        <>
                          <Check size={12} color="#FFFFFF" />
                          <Text style={styles.copiedBtnText}>Copied</Text>
                        </>
                      ) : (
                        <>
                          <Copy size={12} color="#6b21a8" />
                          <Text style={styles.copyCodeBtnText}>Copy Code</Text>
                        </>
                      )}
                    </Pressable>
                  </View>

                  {/* Invite Link Box */}
                  <View style={styles.linkSection}>
                    <Text style={styles.linkLabel}>
                      Or Share Your Direct Invite Link
                    </Text>
                    <View style={styles.linkRow}>
                      <TextInput
                        value={inviteUrl}
                        editable={false}
                        selectTextOnFocus
                        style={styles.linkInput}
                      />
                      <Pressable
                        onPress={() => handleCopy(inviteUrl, "link")}
                        style={[
                          styles.copyLinkBtn,
                          copiedKey === "link" && styles.copiedBtn,
                        ]}
                      >
                        {copiedKey === "link" ? (
                          <>
                            <Check size={13} color="#FFFFFF" />
                            <Text style={styles.copyLinkText}>Copied</Text>
                          </>
                        ) : (
                          <>
                            <Copy size={13} color="#FFFFFF" />
                            <Text style={styles.copyLinkText}>Copy</Text>
                          </>
                        )}
                      </Pressable>
                    </View>
                  </View>

                  {/* WhatsApp Share CTA */}
                  <Pressable
                    onPress={() => {
                      const msg = `Make beat-synced Instagram Reels from your photos in seconds on Clips to Reel! Use my referral code ${info.referralCode} or open my link to sign in: ${inviteUrl}`;
                      void Linking.openURL(
                        `https://wa.me/?text=${encodeURIComponent(msg)}`,
                      );
                    }}
                    style={styles.waBtn}
                  >
                    <MessageCircle size={16} color="#FFFFFF" />
                    <Text style={styles.waBtnText}>
                      Share Invite on WhatsApp
                    </Text>
                  </Pressable>

                  {/* Manual Friend Code Claim */}
                  {info.canClaimReferral && (
                    <View style={styles.claimBox}>
                      <View style={styles.claimLabelRow}>
                        <Ticket size={13} color="#7c3aed" />
                        <Text style={styles.claimLabel}>
                          Have a friend&apos;s referral code? Enter here
                        </Text>
                      </View>
                      <View style={styles.linkRow}>
                        <TextInput
                          value={friendCode}
                          onChangeText={(t) => {
                            setFriendCode(normalizeReferralCode(t));
                            setClaimErr(null);
                          }}
                          placeholder="Enter code"
                          placeholderTextColor="#94a3b8"
                          maxLength={20}
                          autoCapitalize="characters"
                          style={styles.claimInput}
                        />
                        <Pressable
                          disabled={
                            claimingCode ||
                            normalizeReferralCode(friendCode).length < 4
                          }
                          onPress={handleClaimFriendCode}
                          style={[
                            styles.applyBtn,
                            (claimingCode ||
                              normalizeReferralCode(friendCode).length < 4) &&
                              styles.disabled,
                          ]}
                        >
                          {claimingCode ? (
                            <ActivityIndicator size="small" color="#FFFFFF" />
                          ) : (
                            <Text style={styles.applyBtnText}>Apply</Text>
                          )}
                        </Pressable>
                      </View>
                      {claimErr && (
                        <View style={styles.claimErrRow}>
                          <AlertCircle size={12} color="#dc2626" />
                          <Text style={styles.claimErrText}>{claimErr}</Text>
                        </View>
                      )}
                    </View>
                  )}

                  <Pressable onPress={onClose} style={styles.closeFooterBtn}>
                    <Text style={styles.closeFooterText}>Close</Text>
                  </Pressable>
                </>
              ) : null}
            </View>
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(2,6,23,0.7)",
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
  },
  card: {
    width: "100%",
    maxWidth: 400,
    maxHeight: "90%",
    borderRadius: 24,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    overflow: "hidden",
  },
  header: { padding: 22, position: "relative" },
  closeBtn: {
    position: "absolute",
    top: 16,
    right: 16,
    padding: 6,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.16)",
  },
  badge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: "rgba(52,211,153,0.2)",
    borderWidth: 1,
    borderColor: "rgba(110,231,183,0.4)",
    marginBottom: 10,
  },
  badgeText: {
    color: "#a7f3d0",
    fontSize: 9.5,
    fontWeight: "900",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  title: { color: "#FFFFFF", fontSize: 19, fontWeight: "900", paddingRight: 28 },
  subtitle: { marginTop: 6, color: "#e2e8f0", fontSize: 11.5, lineHeight: 17.5 },
  boldWhite: { color: "#FFFFFF", fontWeight: "800" },
  body: { padding: 20, gap: 15 },
  guestBox: { alignItems: "center", gap: 14, paddingVertical: 8 },
  guestCopy: { color: "#475569", fontSize: 12, textAlign: "center", lineHeight: 18 },
  signInBtn: {
    width: "100%",
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: "#020617",
    alignItems: "center",
  },
  signInBtnText: { color: "#FFFFFF", fontSize: 12, fontWeight: "800" },
  loadingBox: { paddingVertical: 28, alignItems: "center", gap: 10 },
  loadingText: { color: "#64748b", fontSize: 12, fontWeight: "600" },
  errorBox: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#fecaca",
    backgroundColor: "#fef2f2",
    padding: 12,
  },
  errorText: { color: "#b91c1c", fontSize: 12, fontWeight: "700" },
  pausedBox: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    backgroundColor: "#f8fafc",
    padding: 14,
  },
  pausedText: { color: "#475569", fontSize: 12, textAlign: "center" },
  progressCard: {
    borderRadius: 16,
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "rgba(226,232,240,0.8)",
    padding: 14,
    gap: 9,
  },
  progressTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  progressLeft: { flexDirection: "row", alignItems: "center", gap: 6 },
  progressTitle: { color: "#334155", fontSize: 12, fontWeight: "800" },
  progressRatio: {
    color: "#047857",
    fontSize: 12,
    fontFamily: "monospace",
    fontWeight: "900",
  },
  progressTrack: {
    height: 8,
    width: "100%",
    borderRadius: 4,
    backgroundColor: "#e2e8f0",
    overflow: "hidden",
  },
  progressFill: { height: "100%", borderRadius: 4 },
  progressBottomRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  joinedRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  progressSub: { color: "#64748b", fontSize: 11, fontWeight: "600" },
  codeCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(233,213,255,0.85)",
    backgroundColor: "rgba(250,245,255,0.6)",
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  codeLabel: {
    color: "#7c3aed",
    fontSize: 9.5,
    fontWeight: "800",
    letterSpacing: 0.6,
  },
  codeValue: {
    color: "#020617",
    fontSize: 16,
    fontFamily: "monospace",
    fontWeight: "900",
    letterSpacing: 2,
    marginTop: 2,
  },
  copyCodeBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 9,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#e9d5ff",
  },
  copyCodeBtnText: { color: "#6b21a8", fontSize: 11, fontWeight: "800" },
  copiedBtn: { backgroundColor: "#059669", borderColor: "#059669" },
  copiedBtnText: { color: "#FFFFFF", fontSize: 11, fontWeight: "800" },
  linkSection: { gap: 6 },
  linkLabel: { color: "#475569", fontSize: 11, fontWeight: "800" },
  linkRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  linkInput: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    backgroundColor: "#f8fafc",
    paddingHorizontal: 11,
    paddingVertical: 9,
    fontFamily: "monospace",
    fontSize: 11,
    color: "#1e293b",
  },
  copyLinkBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: "#0f172a",
  },
  copyLinkText: { color: "#FFFFFF", fontSize: 11.5, fontWeight: "800" },
  waBtn: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: "#059669",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  waBtnText: { color: "#FFFFFF", fontSize: 12, fontWeight: "900" },
  claimBox: {
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#f1f5f9",
    gap: 8,
  },
  claimLabelRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  claimLabel: { color: "#334155", fontSize: 11, fontWeight: "800" },
  claimInput: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    backgroundColor: "#f8fafc",
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontFamily: "monospace",
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 1.4,
    color: "#0f172a",
  },
  applyBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: "#7c3aed",
  },
  applyBtnText: { color: "#FFFFFF", fontSize: 12, fontWeight: "800" },
  claimErrRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  claimErrText: { color: "#dc2626", fontSize: 11, fontWeight: "700" },
  closeFooterBtn: {
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: "#f1f5f9",
    alignItems: "center",
  },
  closeFooterText: { color: "#334155", fontSize: 12, fontWeight: "800" },
  disabled: { opacity: 0.45 },
});
