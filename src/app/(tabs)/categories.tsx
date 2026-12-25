import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  ArrowLeft,
  ArrowRight,
  LayoutGrid,
  Search,
  Sparkles,
  X,
} from "lucide-react-native";
import { getHomeConfig, type HomeCategory } from "../../services/home";
import { getTemplates } from "../../services/templates";
import { subscribeConnectivityRestored } from "../../services/appStatus";
import { useFocusedAutoRefresh } from "../../hooks/useFocusedAutoRefresh";
import type { TemplateItem } from "../../types/template";
import { BrandLogo } from "../../components/BrandLogo";
import { UserAccountMenu } from "../../components/UserAccountMenu";
import { StudioComingSoonModal } from "../../components/StudioComingSoonModal";
import {
  ScrollReveal,
  ScrollRevealProvider,
  useScrollRevealController,
} from "../../components/ScrollReveal";

export default function CategoriesScreen() {
  const [categories, setCategories] = useState<HomeCategory[]>([]);
  const [hasAdminCategoryConfig, setHasAdminCategoryConfig] = useState(false);
  const [allTemplates, setAllTemplates] = useState<TemplateItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [studioModalOpen, setStudioModalOpen] = useState(false);
  const [studioNavigating, setStudioNavigating] = useState(false);
  const hasLoadedCategoriesRef = useRef(false);
  const { contextValue: revealContextValue, scrollProps: revealScrollProps } =
    useScrollRevealController();

  const loadData = useCallback(async () => {
    try {
      const [configRes, templatesRes] = await Promise.all([
        getHomeConfig().catch(() => null),
        getTemplates().catch(() => null),
      ]);
      if (configRes) {
        setCategories(configRes.categories ?? []);
        setHasAdminCategoryConfig(true);
      }
      if (templatesRes?.templates) setAllTemplates(templatesRes.templates);
      if (configRes || templatesRes) {
        hasLoadedCategoriesRef.current = true;
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusedAutoRefresh(loadData);

  useEffect(() => {
    return subscribeConnectivityRestored(() => {
      if (!hasLoadedCategoriesRef.current) {
        void loadData();
      }
    });
  }, [loadData]);

  const countsByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const tpl of allTemplates) {
      const key = tpl.category.trim().toLowerCase();
      map.set(key, (map.get(key) ?? 0) + 1);
    }
    return map;
  }, [allTemplates]);

  const activeCategories = useMemo(() => {
    const base = categories
      .filter((c) => c.is_active !== false)
      .sort((a, b) => a.display_order - b.display_order);

    if (hasAdminCategoryConfig) return base;

    const seen = new Set(base.map((c) => c.target_category.trim().toLowerCase()));
    const extras: HomeCategory[] = [];
    for (const tpl of allTemplates) {
      const key = tpl.category.trim().toLowerCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      extras.push({
        id: `auto-${key}`,
        label: tpl.category,
        target_category: tpl.category,
        thumbnail_url: tpl.thumbnail,
        accent_color: "#7c3aed",
        display_order: base.length + extras.length + 1,
        is_active: true,
        created_at: "",
        updated_at: "",
      });
    }
    return [...base, ...extras];
  }, [categories, hasAdminCategoryConfig, allTemplates]);

  const filteredCategories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return activeCategories;
    return activeCategories.filter(
      (cat) =>
        cat.label.toLowerCase().includes(q) ||
        cat.target_category.toLowerCase().includes(q),
    );
  }, [activeCategories, searchQuery]);

  const handleContinueStudio = () => {
    setStudioNavigating(true);
    setTimeout(() => {
      setStudioModalOpen(false);
      setStudioNavigating(false);
      router.push("/studio");
    }, 180);
  };

  return (
    <SafeAreaView style={styles.safeRoot} edges={["top"]}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Pressable
            onPress={() =>
              router.canGoBack() ? router.back() : router.replace("/(tabs)")
            }
            style={styles.backBtn}
            accessibilityLabel="Go back"
          >
            <ArrowLeft size={16} color="#3f3f46" />
          </Pressable>
          <BrandLogo size="sm" onPress={() => router.replace("/(tabs)")} />
        </View>

        <View style={styles.headerRight}>
          <Pressable
            onPress={() => setStudioModalOpen(true)}
            style={styles.studioPill}
          >
            <Text style={styles.studioPillText}>Studio</Text>
            <ArrowRight size={12} color="#ffffff" />
          </Pressable>
          <UserAccountMenu compact />
        </View>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#7c3aed" />
          <Text style={styles.loadingText}>Loading categories...</Text>
        </View>
      ) : (
        <ScrollRevealProvider value={revealContextValue}>
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            {...revealScrollProps}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => {
                  setRefreshing(true);
                  void loadData();
                }}
                tintColor="#7c3aed"
              />
            }
          >
            <LinearGradient
              colors={[
                "rgba(124, 58, 237, 0.12)",
                "rgba(225, 29, 72, 0.08)",
                "#ffffff",
              ]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.heroCard}
            >
              <View style={styles.badgeRow}>
                <View style={styles.catBadge}>
                  <LayoutGrid size={12} color="#7c3aed" />
                  <Text style={styles.catBadgeText}>All Categories</Text>
                </View>
                <View style={styles.countPill}>
                  <Text style={styles.countPillText}>
                    {filteredCategories.length} niches
                  </Text>
                </View>
              </View>

              <Text style={styles.title}>Explore by Category</Text>
              <Text style={styles.subtitle}>
                Jump straight into curated reel presets tailored to your content
                niche and occasion.
              </Text>

              <View style={styles.searchWrap}>
                <Search size={16} color="#94a3b8" />
                <TextInput
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  placeholder="Search categories (e.g. Trends, Food, Products)..."
                  placeholderTextColor="#94a3b8"
                  style={styles.searchInput}
                />
                {searchQuery.length > 0 && (
                  <Pressable onPress={() => setSearchQuery("")}>
                    <X size={15} color="#71717a" />
                  </Pressable>
                )}
              </View>
            </LinearGradient>

            {filteredCategories.length === 0 ? (
              <View style={styles.emptyCard}>
                <LayoutGrid size={32} color="#cbd5e1" />
                <Text style={styles.emptyTitle}>No matching categories</Text>
                <Text style={styles.emptySub}>
                  Try another keyword or clear your search to see all niches.
                </Text>
                <Pressable
                  onPress={() => setSearchQuery("")}
                  style={styles.emptyBtn}
                >
                  <Text style={styles.emptyBtnText}>Show All Categories</Text>
                </Pressable>
              </View>
            ) : (
              <View style={styles.grid}>
                {filteredCategories.map((cat, idx) => {
                  const count =
                    countsByCategory.get(cat.target_category.trim().toLowerCase()) ??
                    0;
                  const accent = cat.accent_color || "#7c3aed";

                  return (
                    <ScrollReveal
                      key={cat.id}
                      delay={(idx % 2) * 55}
                      style={styles.cardWrap}
                    >
                      <Pressable
                        onPress={() =>
                          router.push({
                            pathname: "/(tabs)/templates",
                            params: { category: cat.target_category },
                          })
                        }
                        style={({ pressed }) => [
                          styles.card,
                          { backgroundColor: accent },
                          pressed && styles.cardPressed,
                        ]}
                      >
                        <LinearGradient
                          colors={[`${accent}ee`, "#0f172a"]}
                          start={{ x: 0, y: 0 }}
                          end={{ x: 1, y: 1 }}
                          style={StyleSheet.absoluteFill}
                        />

                        {!!cat.thumbnail_url && (
                          <Image
                            source={{ uri: cat.thumbnail_url }}
                            style={StyleSheet.absoluteFill}
                            resizeMode="cover"
                          />
                        )}

                        <LinearGradient
                          pointerEvents="none"
                          colors={[
                            "rgba(0,0,0,0.10)",
                            "rgba(0,0,0,0.32)",
                            "rgba(0,0,0,0.85)",
                          ]}
                          locations={[0, 0.45, 1]}
                          style={StyleSheet.absoluteFill}
                        />

                        <View style={styles.footer}>
                          <View style={styles.footerCopy}>
                            <Text style={styles.catLabel} numberOfLines={1}>
                              {cat.label}
                            </Text>
                            {count > 0 ? (
                              <Text style={styles.catCount} numberOfLines={1}>
                                {count} {count === 1 ? "Template" : "Templates"}
                              </Text>
                            ) : (
                              <View style={styles.comingSoonRow}>
                                <Sparkles size={10} color="#fcd34d" />
                                <Text style={styles.catCount} numberOfLines={1}>
                                  Coming Soon
                                </Text>
                              </View>
                            )}
                          </View>

                          <View style={styles.arrowCircle}>
                            <ArrowRight size={13} color="#020617" />
                          </View>
                        </View>
                      </Pressable>
                    </ScrollReveal>
                  );
                })}
              </View>
            )}
          </ScrollView>
        </ScrollRevealProvider>
      )}

      <StudioComingSoonModal
        isOpen={studioModalOpen}
        onClose={() => setStudioModalOpen(false)}
        onContinueToStudio={handleContinueStudio}
        isNavigating={studioNavigating}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeRoot: {
    flex: 1,
    backgroundColor: "#ffffff",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#e4e4e7",
    backgroundColor: "rgba(255, 255, 255, 0.94)",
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
  headerRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  studioPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#09090b",
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
  },
  studioPillText: {
    fontSize: 11.5,
    fontWeight: "700",
    color: "#ffffff",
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
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 28,
  },
  heroCard: {
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 16,
    gap: 8,
  },
  badgeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  catBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#f5f3ff",
    borderWidth: 1,
    borderColor: "#ddd6fe",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  catBadgeText: {
    fontSize: 11,
    fontWeight: "800",
    color: "#7c3aed",
  },
  countPill: {
    backgroundColor: "#f4f4f5",
    borderWidth: 1,
    borderColor: "#e4e4e7",
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: 999,
  },
  countPillText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#52525b",
  },
  title: {
    fontSize: 24,
    fontWeight: "900",
    color: "#09090b",
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 19,
    color: "#52525b",
  },
  searchWrap: {
    marginTop: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: "#1e293b",
    paddingVertical: 0,
  },
  emptyCard: {
    margin: 16,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 22,
    padding: 28,
    alignItems: "center",
    gap: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#1e293b",
    textAlign: "center",
  },
  emptySub: {
    fontSize: 12.5,
    color: "#64748b",
    textAlign: "center",
    lineHeight: 18,
  },
  emptyBtn: {
    marginTop: 6,
    backgroundColor: "#f5f3ff",
    borderWidth: 1,
    borderColor: "#ddd6fe",
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 12,
  },
  emptyBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#6d28d9",
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingTop: 6,
    gap: 10,
  },
  cardWrap: {
    width: "48.4%",
  },
  card: {
    width: "100%",
    aspectRatio: 16 / 10,
    borderRadius: 16,
    overflow: "hidden",
    justifyContent: "flex-end",
    borderWidth: 1,
    borderColor: "rgba(226, 232, 240, 0.7)",
    shadowColor: "#0f172a",
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  cardPressed: {
    opacity: 0.92,
    transform: [{ scale: 0.98 }],
  },
  footer: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: 8,
    padding: 11,
  },
  footerCopy: {
    flex: 1,
    gap: 2,
  },
  catLabel: {
    color: "#ffffff",
    fontSize: 13.5,
    fontWeight: "800",
  },
  catCount: {
    color: "rgba(255, 255, 255, 0.85)",
    fontSize: 10.5,
    fontWeight: "600",
  },
  comingSoonRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  arrowCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: "rgba(255, 255, 255, 0.92)",
    alignItems: "center",
    justifyContent: "center",
  },
});
