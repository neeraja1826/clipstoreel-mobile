import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  ChevronDown,
  Crown,
  FolderOpen,
  Gift,
  LogOut,
  Shield,
  Ticket,
  User as UserIcon,
  Zap,
} from "lucide-react-native";
import { useAuth } from "../context/AuthContext";

interface UserAccountMenuProps {
  compact?: boolean;
}

export const UserAccountMenu: React.FC<UserAccountMenuProps> = ({
  compact = false,
}) => {
  const insets = useSafeAreaInsets();
  const {
    user,
    profile,
    loading,
    signOut,
    openReferralEntryModal,
    openInviteModal,
  } = useAuth();
  const [open, setOpen] = useState(false);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [profile?.avatar_url]);

  if (loading) {
    return (
      <View style={styles.loadingAvatar}>
        <ActivityIndicator size="small" color="#7c3aed" />
      </View>
    );
  }

  if (!user) {
    if (compact) {
      return (
        <Pressable
          onPress={() => router.push("/(auth)/login")}
          style={({ pressed }) => [
            styles.signInButton,
            pressed && styles.pressed,
          ]}
        >
          <UserIcon size={13} color="#7c3aed" />
          <Text style={styles.signInButtonText}>Sign In</Text>
        </Pressable>
      );
    }
    return (
      <View style={styles.signedOutRow}>
        <Pressable
          onPress={() => openReferralEntryModal("")}
          style={({ pressed }) => [
            styles.codeButton,
            pressed && styles.pressed,
          ]}
        >
          <Ticket size={13} color="#059669" />
          <Text style={styles.codeButtonText}>Code?</Text>
        </Pressable>

        <Pressable
          onPress={() => router.push("/(auth)/login")}
          style={({ pressed }) => [
            styles.signInButton,
            pressed && styles.pressed,
          ]}
        >
          <UserIcon size={13} color="#7c3aed" />
          <Text style={styles.signInButtonText}>Sign In</Text>
        </Pressable>
      </View>
    );
  }

  const displayName =
    profile?.full_name ||
    (user.user_metadata?.full_name as string | undefined) ||
    (user.user_metadata?.name as string | undefined) ||
    "Creator";
  const email = profile?.email || user.email || "";
  const avatarUrl =
    profile?.avatar_url ||
    (user.user_metadata?.avatar_url as string | undefined) ||
    (user.user_metadata?.picture as string | undefined) ||
    "";
  const initial = (displayName[0] || email[0] || "U").toUpperCase();
  const isAdmin = profile?.role === "admin";
  const planTier = String(profile?.plan_tier || "basic");
  const isPaid = planTier !== "basic";
  const cleanCredits = Math.max(0, Number(profile?.clean_credits ?? 2));
  const watermarkedCredits = Math.max(
    0,
    Number(profile?.watermarked_credits ?? 3),
  );
  const totalCredits = cleanCredits + watermarkedCredits;

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        style={({ pressed }) => [
          styles.avatarTrigger,
          compact && {
            paddingLeft: 3,
            paddingRight: 3,
            paddingVertical: 3,
            gap: 0,
            justifyContent: "center",
          },
          pressed && styles.pressed,
        ]}
      >
        {avatarUrl && !imgError ? (
          <Image
            source={{ uri: avatarUrl }}
            onError={() => setImgError(true)}
            style={styles.avatarImg}
          />
        ) : (
          <LinearGradient
            colors={["#7c3aed", "#ec4899"]}
            start={{ x: 0, y: 1 }}
            end={{ x: 1, y: 0 }}
            style={styles.avatarInitialBox}
          >
            <Text style={styles.avatarInitialText}>{initial}</Text>
          </LinearGradient>
        )}

        {!compact && (
          <View
            style={[
              styles.creditBadge,
              isAdmin
                ? styles.creditBadgeAdmin
                : isPaid
                  ? styles.creditBadgePaid
                  : styles.creditBadgeBasic,
            ]}
          >
          {isAdmin ? (
            <Shield size={10} color="#7c3aed" />
          ) : isPaid ? (
            <Crown size={10} color="#d97706" fill="#f59e0b" />
          ) : null}
          <Text
            style={[
              styles.creditBadgeText,
              isAdmin
                ? styles.creditTextAdmin
                : isPaid
                  ? styles.creditTextPaid
                  : styles.creditTextBasic,
            ]}
          >
            {isAdmin ? "∞" : `${totalCredits}`}
          </Text>
        </View>
        )}

        {!compact && <ChevronDown size={12} color="#94a3b8" />}
      </Pressable>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable
          style={styles.backdrop}
          onPress={() => setOpen(false)}
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            style={[styles.menuCard, { marginTop: insets.top + 56 }]}
          >
            <View style={styles.profileHeader}>
              <Text style={styles.profileName} numberOfLines={1}>
                {displayName}
              </Text>
              <Text style={styles.profileEmail} numberOfLines={1}>
                {email}
              </Text>

              <View style={styles.balanceCard}>
                <View style={styles.balanceTopRow}>
                  {isAdmin ? (
                    <View style={[styles.tierPill, styles.tierAdmin]}>
                      <Shield size={10} color="#7c3aed" />
                      <Text style={styles.tierAdminText}>ADMIN</Text>
                    </View>
                  ) : isPaid ? (
                    <LinearGradient
                      colors={["#fbbf24", "#f59e0b"]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                      style={styles.tierPill}
                    >
                      <Crown size={10} color="#020617" fill="#020617" />
                      <Text style={styles.tierProText}>
                        {planTier.toUpperCase()}
                      </Text>
                    </LinearGradient>
                  ) : (
                    <View style={[styles.tierPill, styles.tierBasic]}>
                      <Text style={styles.tierBasicText}>BASIC</Text>
                    </View>
                  )}

                  <View style={styles.exportsLeftRow}>
                    <Zap size={12} color="#f59e0b" />
                    <Text style={styles.exportsLeftText}>
                      {isAdmin
                        ? "Unlimited"
                        : `${totalCredits} ${totalCredits === 1 ? "export" : "exports"} left`}
                    </Text>
                  </View>
                </View>

                {!isAdmin && (
                  <View style={styles.splitRow}>
                    <Text style={styles.cleanSplitText}>
                      {cleanCredits} Clean (No WM)
                    </Text>
                    <Text style={styles.dotSep}>•</Text>
                    <Text style={styles.wmSplitText}>
                      {watermarkedCredits} Watermarked
                    </Text>
                  </View>
                )}
              </View>

              {isAdmin ? (
                <View style={[styles.nextStatusPill, styles.nextClean]}>
                  <Text style={styles.nextCleanText}>
                    Admin Unlimited Clean Exports
                  </Text>
                </View>
              ) : cleanCredits > 0 ? (
                <View style={[styles.nextStatusPill, styles.nextClean]}>
                  <Text style={styles.nextCleanText}>
                    Next export: Watermark-Free
                  </Text>
                </View>
              ) : watermarkedCredits > 0 ? (
                <View style={[styles.nextStatusPill, styles.nextWm]}>
                  <Text style={styles.nextWmText}>
                    Next export: Includes Watermark
                  </Text>
                </View>
              ) : (
                <View style={[styles.nextStatusPill, styles.nextEmpty]}>
                  <Text style={styles.nextEmptyText}>
                    0 Exports Left • Top Up to Export
                  </Text>
                </View>
              )}
            </View>

            <View style={styles.menuActions}>
              <Pressable
                onPress={() => {
                  setOpen(false);
                  router.push("/(tabs)/drafts");
                }}
                style={({ pressed }) => [
                  styles.menuItem,
                  pressed && styles.menuItemPressed,
                ]}
              >
                <View style={styles.menuItemLeft}>
                  <FolderOpen size={14} color="#4f46e5" />
                  <Text style={styles.menuItemText}>My Drafts</Text>
                </View>
                {!isPaid && !isAdmin && (
                  <View style={styles.smallProTag}>
                    <Text style={styles.smallProTagText}>PRO</Text>
                  </View>
                )}
              </Pressable>

              <Pressable
                onPress={() => {
                  setOpen(false);
                  openInviteModal();
                }}
                style={({ pressed }) => [
                  styles.menuItem,
                  styles.referMenuItem,
                  pressed && styles.pressed,
                ]}
              >
                <View style={styles.menuItemLeft}>
                  <Gift size={14} color="#059669" />
                  <Text style={styles.referMenuText}>
                    Refer &amp; Earn Free
                  </Text>
                </View>
                <View style={styles.plusCleanTag}>
                  <Text style={styles.plusCleanTagText}>+1 CLEAN</Text>
                </View>
              </Pressable>

              <Pressable
                onPress={() => {
                  setOpen(false);
                  router.push("/pricing");
                }}
                style={({ pressed }) => [
                  styles.menuItem,
                  styles.upgradeMenuItem,
                  pressed && styles.pressed,
                ]}
              >
                <View style={styles.menuItemLeft}>
                  <Crown size={14} color="#d97706" />
                  <Text style={styles.upgradeMenuText}>
                    {isPaid ? "Top Up Clean Exports" : "Upgrade to Pro"}
                  </Text>
                </View>
              </Pressable>

              <Pressable
                onPress={() => {
                  setOpen(false);
                  router.push("/(tabs)/profile");
                }}
                style={({ pressed }) => [
                  styles.menuItem,
                  pressed && styles.menuItemPressed,
                ]}
              >
                <View style={styles.menuItemLeft}>
                  <UserIcon size={14} color="#64748b" />
                  <Text style={styles.menuItemText}>Account &amp; Profile</Text>
                </View>
              </Pressable>

              <Pressable
                onPress={async () => {
                  setOpen(false);
                  await signOut();
                }}
                style={({ pressed }) => [
                  styles.menuItem,
                  pressed && styles.signOutPressed,
                ]}
              >
                <View style={styles.menuItemLeft}>
                  <LogOut size={14} color="#dc2626" />
                  <Text style={styles.signOutText}>Sign Out</Text>
                </View>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  loadingAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#f1f5f9",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    alignItems: "center",
    justifyContent: "center",
  },
  signedOutRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  codeButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#a7f3d0",
    backgroundColor: "rgba(236,253,245,0.9)",
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  codeButtonText: {
    color: "#065f46",
    fontSize: 11,
    fontWeight: "800",
  },
  signInButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 12,
    paddingVertical: 7,
    shadowColor: "#0f172a",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1,
  },
  signInButtonText: {
    color: "#334155",
    fontSize: 12,
    fontWeight: "800",
  },
  pressed: { opacity: 0.8 },
  avatarTrigger: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    backgroundColor: "#FFFFFF",
    padding: 4,
    paddingRight: 8,
    shadowColor: "#0f172a",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1,
  },
  avatarImg: {
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  avatarInitialBox: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarInitialText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "900",
  },
  creditBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 999,
  },
  creditBadgeAdmin: {
    backgroundColor: "#f3e8ff",
    borderWidth: 1,
    borderColor: "#e9d5ff",
  },
  creditBadgePaid: {
    backgroundColor: "#fef3c7",
    borderWidth: 1,
    borderColor: "#fde68a",
  },
  creditBadgeBasic: {
    backgroundColor: "#f1f5f9",
  },
  creditBadgeText: {
    fontSize: 9,
    fontWeight: "900",
  },
  creditTextAdmin: { color: "#6b21a8" },
  creditTextPaid: { color: "#92400e" },
  creditTextBasic: { color: "#475569" },
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(2,6,23,0.3)",
    alignItems: "flex-end",
    paddingRight: 14,
  },
  menuCard: {
    width: 276,
    borderRadius: 18,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    padding: 8,
    shadowColor: "#0f172a",
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.18,
    shadowRadius: 28,
    elevation: 14,
  },
  profileHeader: {
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#f1f5f9",
    gap: 8,
  },
  profileName: {
    color: "#0f172a",
    fontSize: 12,
    fontWeight: "900",
  },
  profileEmail: {
    color: "#64748b",
    fontSize: 11,
    marginTop: -6,
  },
  balanceCard: {
    borderRadius: 12,
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "rgba(226,232,240,0.8)",
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 6,
  },
  balanceTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  tierPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 999,
  },
  tierAdmin: {
    backgroundColor: "#f3e8ff",
    borderWidth: 1,
    borderColor: "#e9d5ff",
  },
  tierBasic: {
    backgroundColor: "#e2e8f0",
  },
  tierAdminText: { color: "#6b21a8", fontSize: 9, fontWeight: "900" },
  tierProText: { color: "#020617", fontSize: 9, fontWeight: "900" },
  tierBasicText: { color: "#334155", fontSize: 9, fontWeight: "900" },
  exportsLeftRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  exportsLeftText: {
    color: "#1e293b",
    fontSize: 11,
    fontWeight: "800",
  },
  splitRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 5,
    borderTopWidth: 1,
    borderTopColor: "rgba(226,232,240,0.6)",
  },
  cleanSplitText: { color: "#047857", fontSize: 10, fontWeight: "800" },
  dotSep: { color: "#cbd5e1", fontSize: 10 },
  wmSplitText: { color: "#b45309", fontSize: 10, fontWeight: "800" },
  nextStatusPill: {
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
  nextClean: { backgroundColor: "#ecfdf5", borderColor: "#a7f3d0" },
  nextCleanText: { color: "#047857", fontSize: 10, fontWeight: "800" },
  nextWm: { backgroundColor: "#fffbeb", borderColor: "#fde68a" },
  nextWmText: { color: "#92400e", fontSize: 10, fontWeight: "800" },
  nextEmpty: { backgroundColor: "#fef2f2", borderColor: "#fecaca" },
  nextEmptyText: { color: "#b91c1c", fontSize: 10, fontWeight: "800" },
  menuActions: {
    paddingTop: 6,
    gap: 4,
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: 12,
  },
  menuItemPressed: { backgroundColor: "#f8fafc" },
  menuItemLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  menuItemText: {
    color: "#334155",
    fontSize: 12,
    fontWeight: "800",
  },
  smallProTag: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
    backgroundColor: "#fef3c7",
  },
  smallProTagText: { color: "#92400e", fontSize: 9, fontWeight: "900" },
  referMenuItem: { backgroundColor: "rgba(236,253,245,0.75)" },
  referMenuText: { color: "#065f46", fontSize: 12, fontWeight: "800" },
  plusCleanTag: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
    backgroundColor: "rgba(167,243,208,0.8)",
  },
  plusCleanTagText: { color: "#064e3b", fontSize: 9, fontWeight: "900" },
  upgradeMenuItem: { backgroundColor: "rgba(255,251,235,0.8)" },
  upgradeMenuText: { color: "#92400e", fontSize: 12, fontWeight: "800" },
  signOutPressed: { backgroundColor: "#fef2f2" },
  signOutText: { color: "#dc2626", fontSize: 12, fontWeight: "800" },
});
