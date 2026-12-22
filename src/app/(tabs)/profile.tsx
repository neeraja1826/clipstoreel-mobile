import React, { useEffect, useState } from "react";
import {
  Image,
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
  Crown,
  FileText,
  FolderOpen,
  Gift,
  LogOut,
  Mail,
  MessageCircle,
  Shield,
  Sparkles,
  Ticket,
  User as UserIcon,
} from "lucide-react-native";
import { useAuth } from "../../context/AuthContext";
import { BrandLogo } from "../../components/BrandLogo";
import { UpgradeProModal } from "../../components/UpgradeProModal";
import { CLIPSTOREEL_LEGAL_URLS } from "../../constants/legalUrls";

export default function ProfileScreen() {
  const {
    session,
    user,
    profile,
    signOut,
    refreshProfile,
    openInviteModal,
    openReferralEntryModal,
  } = useAuth();
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [avatarImageError, setAvatarImageError] = useState(false);

  const isPro = Boolean(
    profile && profile.plan_tier && profile.plan_tier !== "basic",
  );
  const isAdmin = profile?.role === "admin";
  const displayName =
    profile?.full_name ||
    (user?.user_metadata?.full_name as string | undefined) ||
    (user?.user_metadata?.name as string | undefined) ||
    user?.email?.split("@")[0] ||
    "Creator";
  const avatarUrl =
    profile?.avatar_url ||
    (user?.user_metadata?.avatar_url as string | undefined) ||
    (user?.user_metadata?.picture as string | undefined) ||
    "";

  useEffect(() => {
    setAvatarImageError(false);
  }, [avatarUrl]);

  return (
    <SafeAreaView style={styles.safeRoot} edges={["top"]}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Pressable
            onPress={() =>
              router.canGoBack() ? router.back() : router.replace("/(tabs)")
            }
            style={styles.backBtn}
          >
            <ArrowLeft size={16} color="#3f3f46" />
          </Pressable>
          <BrandLogo size="sm" onPress={() => router.replace("/(tabs)")} />
        </View>
        {session && (
          <Pressable
            onPress={() => {
              void signOut().then(() => router.replace("/(tabs)"));
            }}
            style={styles.signOutBtn}
          >
            <LogOut size={14} color="#dc2626" />
            <Text style={styles.signOutText}>Sign Out</Text>
          </Pressable>
        )}
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {!session ? (
          <View style={styles.guestCard}>
            <View style={styles.guestIcon}>
              <UserIcon size={26} color="#7c3aed" />
            </View>
            <Text style={styles.guestTitle}>Sign In to View Profile</Text>
            <Text style={styles.guestSub}>
              Access your export credits, cloud drafts, referral rewards &
              receipts.
            </Text>
            <View style={styles.guestActions}>
              <Pressable
                onPress={() => router.push("/(auth)/login")}
                style={styles.primaryBtn}
              >
                <Text style={styles.primaryBtnText}>Sign In</Text>
              </Pressable>
              <Pressable
                onPress={() => router.push("/(auth)/register")}
                style={styles.secondaryBtn}
              >
                <Text style={styles.secondaryBtnText}>Create Account</Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <>
            {/* Account Summary Card */}
            <LinearGradient
              colors={["#0f172a", "#18181b"]}
              style={styles.profileCard}
            >
              <View style={styles.profileTopRow}>
                <View style={styles.avatar}>
                  {avatarUrl && !avatarImageError ? (
                    <Image
                      source={{ uri: avatarUrl }}
                      onError={() => setAvatarImageError(true)}
                      style={styles.avatarImage}
                    />
                  ) : (
                    <Text style={styles.avatarText}>
                      {displayName.charAt(0).toUpperCase()}
                    </Text>
                  )}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.profileName} numberOfLines={1}>
                    {displayName}
                  </Text>
                  <Text style={styles.profileEmail} numberOfLines={1}>
                    {user?.email || ""}
                  </Text>
                </View>
                <View style={styles.planPill}>
                  <Crown
                    size={11}
                    color={isPro || isAdmin ? "#fbbf24" : "#cbd5e1"}
                  />
                  <Text style={styles.planPillText}>
                    {isAdmin ? "ADMIN" : isPro ? "PRO" : "BASIC"}
                  </Text>
                </View>
              </View>

              <View style={styles.creditsGrid}>
                <View style={styles.creditBox}>
                  <Text style={styles.creditVal}>
                    {isAdmin ? "∞" : profile?.clean_credits ?? 0}
                  </Text>
                  <Text style={styles.creditLbl}>Clean Exports</Text>
                </View>
                <View style={styles.creditBox}>
                  <Text style={styles.creditVal}>
                    {isAdmin ? "∞" : profile?.watermarked_credits ?? 0}
                  </Text>
                  <Text style={styles.creditLbl}>Watermarked</Text>
                </View>
                <View style={styles.creditBox}>
                  <Text style={styles.creditVal}>
                    {isAdmin ? 99 : profile?.draft_slots ?? 0}
                  </Text>
                  <Text style={styles.creditLbl}>Draft Slots</Text>
                </View>
              </View>

              <Pressable
                onPress={() => setUpgradeOpen(true)}
                style={styles.upgradeCtaWrap}
              >
                <LinearGradient
                  colors={["#f59e0b", "#ea580c"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.upgradeCta}
                >
                  <Sparkles size={15} color="#ffffff" />
                  <Text style={styles.upgradeCtaText}>
                    {isPro ? "Top Up Export Credits" : "Upgrade to Pro"}
                  </Text>
                  <ArrowRight size={15} color="#ffffff" />
                </LinearGradient>
              </Pressable>
            </LinearGradient>

            {/* Quick Menu */}
            <View style={styles.menuCard}>
              <Pressable
                onPress={openInviteModal}
                style={styles.menuRow}
              >
                <View style={[styles.menuIcon, { backgroundColor: "#ecfdf5" }]}>
                  <Gift size={16} color="#059669" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.menuTitle}>Invite Friends & Earn +3</Text>
                  <Text style={styles.menuSub}>
                    Share your code and unlock free clean exports
                  </Text>
                </View>
                <ArrowRight size={15} color="#a1a1aa" />
              </Pressable>

              {!profile?.referred_by && (
                <Pressable
                  onPress={() => openReferralEntryModal("")}
                  style={styles.menuRow}
                >
                  <View
                    style={[styles.menuIcon, { backgroundColor: "#eef2ff" }]}
                  >
                    <Ticket size={16} color="#4f46e5" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.menuTitle}>Enter Referral Code</Text>
                    <Text style={styles.menuSub}>
                      Your friend gets +1 free clean export
                    </Text>
                  </View>
                  <ArrowRight size={15} color="#a1a1aa" />
                </Pressable>
              )}

              <Pressable
                onPress={() => router.push("/(tabs)/drafts")}
                style={styles.menuRow}
              >
                <View style={[styles.menuIcon, { backgroundColor: "#f5f3ff" }]}>
                  <FolderOpen size={16} color="#7c3aed" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.menuTitle}>My Cloud Drafts</Text>
                  <Text style={styles.menuSub}>
                    Resume saved templates and custom edits
                  </Text>
                </View>
                <ArrowRight size={15} color="#a1a1aa" />
              </Pressable>
            </View>
          </>
        )}

        {/* Support (Email & WhatsApp) */}
        <View style={styles.sectionBlock}>
          <Text style={styles.sectionLabel}>SUPPORT</Text>
          <View style={styles.menuCard}>
            <Pressable
              onPress={() => Linking.openURL("mailto:support@clipstoreel.com")}
              style={styles.menuRow}
            >
              <View style={[styles.menuIcon, { backgroundColor: "#eef2ff" }]}>
                <Mail size={16} color="#4f46e5" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.menuTitle}>Email Support</Text>
                <Text style={styles.menuSub}>support@clipstoreel.com</Text>
              </View>
              <ArrowRight size={15} color="#a1a1aa" />
            </Pressable>

            <Pressable
              onPress={() =>
                Linking.openURL(
                  `https://wa.me/919014068181?text=${encodeURIComponent(
                    "Hi Clips to Reel team, I need help with my reel.",
                  )}`,
                )
              }
              style={[styles.menuRow, { borderBottomWidth: 0 }]}
            >
              <View style={[styles.menuIcon, { backgroundColor: "#ecfdf5" }]}>
                <MessageCircle size={16} color="#059669" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.menuTitle}>WhatsApp Support</Text>
                <Text style={styles.menuSub}>
                  +91 89715 14548 • Fast creator help
                </Text>
              </View>
              <ArrowRight size={15} color="#a1a1aa" />
            </Pressable>
          </View>
        </View>

        {/* Legal Policies */}
        <View style={styles.sectionBlock}>
          <Text style={styles.sectionLabel}>LEGAL</Text>
          <View style={styles.menuCard}>
            <Pressable
              onPress={() => void Linking.openURL(CLIPSTOREEL_LEGAL_URLS.privacy)}
              style={styles.menuRow}
            >
              <View style={[styles.menuIcon, { backgroundColor: "#f4f4f5" }]}>
                <Shield size={16} color="#52525b" />
              </View>
              <Text style={[styles.menuTitle, { flex: 1 }]}>Privacy Policy</Text>
              <ArrowRight size={15} color="#a1a1aa" />
            </Pressable>

            <Pressable
              onPress={() => void Linking.openURL(CLIPSTOREEL_LEGAL_URLS.terms)}
              style={styles.menuRow}
            >
              <View style={[styles.menuIcon, { backgroundColor: "#f4f4f5" }]}>
                <FileText size={16} color="#52525b" />
              </View>
              <Text style={[styles.menuTitle, { flex: 1 }]}>
                Terms of Service
              </Text>
              <ArrowRight size={15} color="#a1a1aa" />
            </Pressable>

            <Pressable
              onPress={() =>
                void Linking.openURL(CLIPSTOREEL_LEGAL_URLS.refundPolicy)
              }
              style={styles.menuRow}
            >
              <View style={[styles.menuIcon, { backgroundColor: "#f4f4f5" }]}>
                <FileText size={16} color="#52525b" />
              </View>
              <Text style={[styles.menuTitle, { flex: 1 }]}>Refund Policy</Text>
              <ArrowRight size={15} color="#a1a1aa" />
            </Pressable>

            <Pressable
              onPress={() =>
                void Linking.openURL(CLIPSTOREEL_LEGAL_URLS.accountDeletion)
              }
              style={[styles.menuRow, { borderBottomWidth: 0 }]}
            >
              <View style={[styles.menuIcon, { backgroundColor: "#f4f4f5" }]}>
                <Shield size={16} color="#52525b" />
              </View>
              <Text style={[styles.menuTitle, { flex: 1 }]}>
                Account Deletion
              </Text>
              <ArrowRight size={15} color="#a1a1aa" />
            </Pressable>
          </View>
        </View>
      </ScrollView>

      <UpgradeProModal
        isOpen={upgradeOpen}
        onClose={() => setUpgradeOpen(false)}
        reason={isPro ? "TOPUP" : "PRO_TEMPLATE_REQUIRED"}
        onSuccess={() => void refreshProfile()}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeRoot: {
    flex: 1,
    backgroundColor: "#fafafa",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: "#ffffff",
    borderBottomWidth: 1,
    borderBottomColor: "#e4e4e7",
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  backBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#f4f4f5",
    borderWidth: 1,
    borderColor: "#e4e4e7",
    alignItems: "center",
    justifyContent: "center",
  },
  signOutBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#fef2f2",
    borderWidth: 1,
    borderColor: "#fecaca",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  signOutText: {
    fontSize: 11.5,
    fontWeight: "700",
    color: "#dc2626",
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
    gap: 16,
  },
  guestCard: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e4e4e7",
    borderRadius: 22,
    padding: 24,
    alignItems: "center",
    gap: 10,
  },
  guestIcon: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: "#f5f3ff",
    alignItems: "center",
    justifyContent: "center",
  },
  guestTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#09090b",
  },
  guestSub: {
    fontSize: 13,
    lineHeight: 19,
    color: "#52525b",
    textAlign: "center",
  },
  guestActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 6,
  },
  primaryBtn: {
    backgroundColor: "#09090b",
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 12,
  },
  primaryBtnText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#ffffff",
  },
  secondaryBtn: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#d4d4d8",
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 12,
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#09090b",
  },
  profileCard: {
    borderRadius: 24,
    padding: 18,
    gap: 16,
  },
  profileTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    overflow: "hidden",
    backgroundColor: "#7c3aed",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarImage: {
    width: "100%",
    height: "100%",
  },
  avatarText: {
    fontSize: 18,
    fontWeight: "900",
    color: "#ffffff",
  },
  profileName: {
    fontSize: 16,
    fontWeight: "800",
    color: "#ffffff",
  },
  profileEmail: {
    fontSize: 12,
    color: "#a1a1aa",
    marginTop: 1,
  },
  planPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(255,255,255,0.1)",
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  planPillText: {
    fontSize: 10,
    fontWeight: "900",
    color: "#fef3c7",
  },
  creditsGrid: {
    flexDirection: "row",
    gap: 8,
  },
  creditBox: {
    flex: 1,
    backgroundColor: "rgba(255,255,255,0.07)",
    borderRadius: 14,
    paddingVertical: 10,
    alignItems: "center",
  },
  creditVal: {
    fontSize: 20,
    fontWeight: "900",
    color: "#ffffff",
  },
  creditLbl: {
    fontSize: 10.5,
    color: "#a1a1aa",
    marginTop: 2,
  },
  upgradeCtaWrap: {
    borderRadius: 14,
    overflow: "hidden",
  },
  upgradeCta: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    paddingVertical: 12,
  },
  upgradeCtaText: {
    fontSize: 13.5,
    fontWeight: "800",
    color: "#ffffff",
  },
  menuCard: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e4e4e7",
    borderRadius: 20,
    overflow: "hidden",
  },
  menuRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#f4f4f5",
  },
  menuIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  menuTitle: {
    fontSize: 13.5,
    fontWeight: "700",
    color: "#09090b",
  },
  menuSub: {
    fontSize: 11.5,
    color: "#71717a",
    marginTop: 1,
  },
  sectionBlock: {
    gap: 8,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: "800",
    color: "#71717a",
    letterSpacing: 0.8,
    paddingHorizontal: 4,
  },
});
