import React, { useEffect, useRef } from "react";
import {
  Animated,
  Dimensions,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  ArrowRight,
  Camera,
  Compass,
  Crown,
  Flame,
  FolderOpen,
  Home,
  LayoutGrid,
  MessageCircle,
  Sparkles,
  X,
  Zap,
} from "lucide-react-native";
import { BrandLogo } from "./BrandLogo";
import { useAuth } from "../context/AuthContext";

interface MobileNavDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenStudio: () => void;
  onOpenProducts?: () => void;
  onScrollToHowItWorks?: () => void;
}

const DRAWER_WIDTH = Math.min(310, Math.round(Dimensions.get("window").width * 0.82));

export const MobileNavDrawer: React.FC<MobileNavDrawerProps> = ({
  isOpen,
  onClose,
  onOpenStudio,
  onOpenProducts,
  onScrollToHowItWorks,
}) => {
  const insets = useSafeAreaInsets();
  const { user, profile } = useAuth();
  const isAdmin = profile?.role === "admin";
  const isPaid = Boolean(profile?.plan_tier && profile.plan_tier !== "basic");

  const slideAnim = useRef(new Animated.Value(-DRAWER_WIDTH)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (isOpen) {
      slideAnim.setValue(-DRAWER_WIDTH);
      fadeAnim.setValue(0);
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.spring(slideAnim, {
          toValue: 0,
          stiffness: 360,
          damping: 34,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [isOpen, slideAnim, fadeAnim]);

  const navigateAndClose = (path: string) => {
    onClose();
    router.push(path as never);
  };

  return (
    <Modal
      visible={isOpen}
      transparent
      animationType="none"
      onRequestClose={onClose}
    >
      <View style={styles.root}>
        <Animated.View style={[styles.backdrop, { opacity: fadeAnim }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        </Animated.View>

        <Animated.View
          style={[
            styles.drawer,
            {
              width: DRAWER_WIDTH,
              paddingTop: insets.top,
              paddingBottom: Math.max(12, insets.bottom),
              transform: [{ translateX: slideAnim }],
            },
          ]}
        >
          <View style={styles.drawerHeader}>
            <BrandLogo size="sm" showProBadge={isPaid && !isAdmin} />
            <Pressable
              onPress={onClose}
              accessibilityLabel="Close menu"
              style={({ pressed }) => [
                styles.closeButton,
                pressed && styles.pressed,
              ]}
            >
              <X size={16} color="#64748b" />
            </Pressable>
          </View>

          <ScrollView
            style={styles.navScroll}
            contentContainerStyle={styles.navContent}
            showsVerticalScrollIndicator={false}
          >
            <Pressable
              onPress={() => navigateAndClose("/(tabs)")}
              style={({ pressed }) => [
                styles.navItem,
                pressed && styles.navItemPurplePressed,
              ]}
            >
              <Home size={16} color="#7c3aed" />
              <Text style={styles.navLabel}>Home</Text>
            </Pressable>

            <Pressable
              onPress={() => navigateAndClose("/(tabs)/templates")}
              style={({ pressed }) => [
                styles.navItem,
                pressed && styles.navItemRosePressed,
              ]}
            >
              <Flame size={16} color="#f43f5e" />
              <Text style={styles.navLabel}>Trending Templates</Text>
            </Pressable>

            <Pressable
              onPress={() => navigateAndClose("/(tabs)/featured")}
              style={({ pressed }) => [
                styles.navItem,
                pressed && styles.navItemPurplePressed,
              ]}
            >
              <Compass size={16} color="#4f46e5" />
              <Text style={styles.navLabel}>Featured Vault</Text>
            </Pressable>

            <Pressable
              onPress={() => {
                onClose();
                onOpenStudio();
              }}
              style={({ pressed }) => [
                styles.navItemBetween,
                pressed && styles.navItemPurplePressed,
              ]}
            >
              <View style={styles.navItemLeft}>
                <Camera size={16} color="#7c3aed" />
                <Text style={styles.navLabel}>Custom Studio</Text>
              </View>
              <View style={styles.betaBadge}>
                <Text style={styles.betaBadgeText}>BETA</Text>
              </View>
            </Pressable>

            <Pressable
              onPress={() => navigateAndClose("/(tabs)/drafts")}
              style={({ pressed }) => [
                styles.navItemBetween,
                pressed && styles.navItemIndigoPressed,
              ]}
            >
              <View style={styles.navItemLeft}>
                <FolderOpen size={16} color="#4f46e5" />
                <Text style={styles.navLabel}>My Drafts</Text>
              </View>
              {!isPaid && !isAdmin && (
                <View style={styles.proBadge}>
                  <Text style={styles.proBadgeText}>PRO</Text>
                </View>
              )}
            </Pressable>

            <Pressable
              onPress={() => {
                onClose();
                if (onScrollToHowItWorks) {
                  onScrollToHowItWorks();
                } else {
                  router.push("/(tabs)");
                }
              }}
              style={({ pressed }) => [
                styles.navItem,
                pressed && styles.navItemSlatePressed,
              ]}
            >
              <Zap size={16} color="#6366f1" />
              <Text style={styles.navLabel}>How it Works</Text>
            </Pressable>

            <Pressable
              onPress={() => navigateAndClose("/pricing")}
              style={({ pressed }) => [
                styles.navItem,
                styles.pricingItem,
                pressed && styles.pressed,
              ]}
            >
              <Crown size={16} color="#f59e0b" />
              <Text style={styles.pricingLabel}>
                {isPaid ? "Top Up Pro Credits" : "Pricing & Pro Pack"}
              </Text>
            </Pressable>
          </ScrollView>

          <View style={styles.footer}>
            {!user && (
              <Pressable
                onPress={() => navigateAndClose("/(auth)/login")}
                style={({ pressed }) => [
                  styles.signInBtn,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.signInBtnText}>Sign In with Google</Text>
                <ArrowRight size={14} color="#FFFFFF" />
              </Pressable>
            )}

            {onOpenProducts && (
              <Pressable
                onPress={() => {
                  onClose();
                  onOpenProducts();
                }}
                style={({ pressed }) => [
                  styles.productsBtn,
                  pressed && styles.pressed,
                ]}
              >
                <LayoutGrid size={14} color="#7c3aed" />
                <Text style={styles.productsBtnText}>IntelEra AI Products</Text>
              </Pressable>
            )}

            <Pressable
              onPress={() =>
                Linking.openURL(
                  "https://wa.me/919014068181?text=Hi%20Clips%20to%20Reel%20team%2C%20I%20need%20help%20with%20my%20reel.",
                )
              }
              style={({ pressed }) => [
                styles.whatsappBtn,
                pressed && styles.pressed,
              ]}
            >
              <MessageCircle size={14} color="#059669" />
              <Text style={styles.whatsappBtnText}>WhatsApp Support</Text>
            </Pressable>

            <View style={styles.brandCaptionRow}>
              <Sparkles size={11} color="#a855f7" />
              <Text style={styles.brandCaptionText}>
                Clips to Reel by IntelEra AI
              </Text>
            </View>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    flexDirection: "row",
  },
  backdrop: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "rgba(2,6,23,0.55)",
  },
  drawer: {
    height: "100%",
    backgroundColor: "#FFFFFF",
    justifyContent: "space-between",
    shadowColor: "#0f172a",
    shadowOffset: { width: 8, height: 0 },
    shadowOpacity: 0.25,
    shadowRadius: 24,
    elevation: 20,
  },
  drawerHeader: {
    height: 64,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(226,232,240,0.8)",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  closeButton: {
    padding: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    backgroundColor: "#FFFFFF",
  },
  navScroll: {
    flex: 1,
  },
  navContent: {
    padding: 12,
    gap: 4,
  },
  navItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 12,
  },
  navItemBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 12,
  },
  navItemLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  navItemPurplePressed: { backgroundColor: "#faf5ff" },
  navItemRosePressed: { backgroundColor: "#fff1f2" },
  navItemIndigoPressed: { backgroundColor: "#eef2ff" },
  navItemSlatePressed: { backgroundColor: "#f1f5f9" },
  navLabel: {
    color: "#1e293b",
    fontSize: 13.5,
    fontWeight: "800",
  },
  betaBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
    backgroundColor: "#f3e8ff",
  },
  betaBadgeText: {
    color: "#7e22ce",
    fontSize: 9,
    fontWeight: "900",
  },
  proBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
    backgroundColor: "#fef3c7",
  },
  proBadgeText: {
    color: "#92400e",
    fontSize: 9,
    fontWeight: "900",
  },
  pricingItem: {
    backgroundColor: "rgba(255,251,235,0.7)",
  },
  pricingLabel: {
    color: "#92400e",
    fontSize: 13.5,
    fontWeight: "800",
  },
  footer: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: "#f1f5f9",
    gap: 10,
  },
  signInBtn: {
    paddingVertical: 11,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: "#020617",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  signInBtnText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "800",
  },
  productsBtn: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: "#faf5ff",
    borderWidth: 1,
    borderColor: "rgba(233,213,255,0.8)",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  productsBtnText: {
    color: "#6b21a8",
    fontSize: 12,
    fontWeight: "800",
  },
  whatsappBtn: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: "#ecfdf5",
    borderWidth: 1,
    borderColor: "#a7f3d0",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  whatsappBtnText: {
    color: "#065f46",
    fontSize: 12,
    fontWeight: "800",
  },
  brandCaptionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingTop: 2,
  },
  brandCaptionText: {
    color: "#94a3b8",
    fontSize: 10,
    fontWeight: "600",
  },
  pressed: { opacity: 0.85 },
});
