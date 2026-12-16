import React from "react";
import {
  Image,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import {
  Clock,
  ExternalLink,
  LayoutGrid,
  Sparkles,
  X,
} from "lucide-react-native";
import { INTELERA_PRODUCTS } from "../data/inteleraProducts";

interface IntelEraProductsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const IntelEraProductsModal: React.FC<IntelEraProductsModalProps> = ({
  isOpen,
  onClose,
}) => {
  return (
    <Modal
      visible={isOpen}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable onPress={(e) => e.stopPropagation()} style={styles.card}>
          {/* Header */}
          <LinearGradient
            colors={["#f8fafc", "rgba(250,245,255,0.65)", "#ffffff"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.header}
          >
            <View style={styles.headerLeft}>
              <View style={styles.headerIconBox}>
                <LayoutGrid size={19} color="#7e22ce" />
              </View>
              <View style={styles.headerCopy}>
                <Text style={styles.headerTitle} numberOfLines={1}>
                  IntelEra AI Products
                </Text>
                <Text style={styles.headerSubtitle}>
                  Explore our suite of AI tools &amp; intelligent platforms
                </Text>
              </View>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <X size={16} color="#64748b" />
            </Pressable>
          </LinearGradient>

          {/* Product Grid */}
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {INTELERA_PRODUCTS.map((product) => {
              const displayHost = product.url
                ? product.url
                    .replace(/^https?:\/\/(www\.)?/, "")
                    .replace(/\/$/, "")
                : "";

              const openUrl = () => {
                if (product.url) void Linking.openURL(product.url);
              };

              if (product.comingSoon) {
                return (
                  <Pressable
                    key={product.id}
                    onPress={openUrl}
                    style={({ pressed }) => [
                      styles.soonCard,
                      pressed && styles.pressed,
                    ]}
                  >
                    <View style={styles.cardTopRow}>
                      <LinearGradient
                        colors={["#7c3aed", "#4f46e5", "#d946ef"]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={styles.soonLogoBox}
                      >
                        <Sparkles size={22} color="#FFFFFF" />
                      </LinearGradient>
                      <View style={styles.cardInfo}>
                        <View style={styles.cardTitleRow}>
                          <Text style={styles.cardTitle}>{product.name}</Text>
                          <View style={styles.soonBadge}>
                            <Clock size={10} color="#7e22ce" />
                            <Text style={styles.soonBadgeText}>SOON</Text>
                          </View>
                        </View>
                        <Text style={styles.cardTagline}>{product.tagline}</Text>
                      </View>
                    </View>

                    <Text style={styles.cardDesc}>{product.description}</Text>

                    {!!product.url && (
                      <View style={styles.soonFooter}>
                        <Text style={styles.soonHost} numberOfLines={1}>
                          {displayHost}
                        </Text>
                        <View style={styles.visitRow}>
                          <Text style={styles.soonVisitText}>
                            Visit IntelEra AI
                          </Text>
                          <ExternalLink size={12} color="#7c3aed" />
                        </View>
                      </View>
                    )}
                  </Pressable>
                );
              }

              return (
                <Pressable
                  key={product.id}
                  onPress={openUrl}
                  style={({ pressed }) => [
                    styles.productCard,
                    pressed && styles.pressed,
                  ]}
                >
                  <View style={styles.cardTopRow}>
                    <View style={styles.logoFrame}>
                      {product.imageSource && (
                        <Image
                          source={product.imageSource}
                          style={styles.logoImg}
                          resizeMode="contain"
                        />
                      )}
                    </View>
                    <View style={styles.cardInfo}>
                      <View style={styles.cardTitleRow}>
                        <Text style={styles.cardTitle}>{product.name}</Text>
                        <View style={styles.extCircle}>
                          <ExternalLink size={11} color="#94a3b8" />
                        </View>
                      </View>
                      <Text style={styles.productTagline}>{product.tagline}</Text>
                    </View>
                  </View>

                  <Text style={styles.cardDesc}>{product.description}</Text>

                  <View style={styles.productFooter}>
                    <Text style={styles.productHost} numberOfLines={1}>
                      {displayHost}
                    </Text>
                    <Text style={styles.visitLink}>Visit →</Text>
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>

          <View style={styles.footer}>
            <Text style={styles.footerCredit}>
              Built by IntelEra AI • Hyderabad, India
            </Text>
            <Pressable onPress={onClose}>
              <Text style={styles.footerClose}>Close</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(2,6,23,0.65)",
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
  },
  card: {
    width: "100%",
    maxWidth: 460,
    maxHeight: "86%",
    borderRadius: 24,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.25,
    shadowRadius: 30,
    elevation: 18,
  },
  header: {
    paddingHorizontal: 18,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#f1f5f9",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
    minWidth: 0,
  },
  headerIconBox: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: "rgba(243,232,255,0.85)",
    borderWidth: 1,
    borderColor: "#e9d5ff",
    alignItems: "center",
    justifyContent: "center",
  },
  headerCopy: { flex: 1, minWidth: 0 },
  headerTitle: { color: "#020617", fontSize: 16, fontWeight: "900" },
  headerSubtitle: { color: "#64748b", fontSize: 11, marginTop: 1 },
  closeBtn: {
    padding: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    backgroundColor: "#FFFFFF",
  },
  scroll: { flexGrow: 0 },
  scrollContent: { padding: 16, gap: 12 },
  productCard: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "rgba(226,232,240,0.9)",
    backgroundColor: "#FFFFFF",
    padding: 15,
    gap: 10,
  },
  soonCard: {
    borderRadius: 18,
    borderWidth: 2,
    borderStyle: "dashed",
    borderColor: "rgba(233,213,255,0.9)",
    backgroundColor: "#faf5ff",
    padding: 15,
    gap: 10,
  },
  cardTopRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  logoFrame: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "rgba(226,232,240,0.85)",
    padding: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  logoImg: {
    width: "100%",
    height: "100%",
    borderRadius: 10,
  },
  soonLogoBox: {
    width: 56,
    height: 56,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  cardInfo: { flex: 1, minWidth: 0, gap: 3 },
  cardTitleRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 8,
  },
  cardTitle: { color: "#020617", fontSize: 15, fontWeight: "900", flex: 1 },
  extCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    alignItems: "center",
    justifyContent: "center",
  },
  soonBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 999,
    backgroundColor: "#f3e8ff",
    borderWidth: 1,
    borderColor: "#e9d5ff",
  },
  soonBadgeText: { color: "#7e22ce", fontSize: 9, fontWeight: "900" },
  productTagline: { color: "#7c3aed", fontSize: 11, fontWeight: "800" },
  cardTagline: { color: "#6b21a8", fontSize: 11, fontWeight: "800" },
  cardDesc: { color: "#475569", fontSize: 12, lineHeight: 17.5 },
  productFooter: {
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: "#f1f5f9",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  productHost: { color: "#94a3b8", fontSize: 11, fontWeight: "700" },
  visitLink: { color: "#7c3aed", fontSize: 11, fontWeight: "800" },
  soonFooter: {
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: "rgba(243,232,255,0.9)",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  soonHost: { color: "#7c3aed", fontSize: 11, fontWeight: "700" },
  visitRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  soonVisitText: { color: "#7c3aed", fontSize: 11, fontWeight: "800" },
  footer: {
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: "#f1f5f9",
    backgroundColor: "rgba(248,250,252,0.8)",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  footerCredit: { color: "#64748b", fontSize: 11 },
  footerClose: { color: "#334155", fontSize: 11.5, fontWeight: "800" },
  pressed: { opacity: 0.85 },
});
