import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  Flame,
  Search,
  Sparkles,
  X,
} from "lucide-react-native";
import { getHomeConfig, type HomeConfig } from "../../services/home";
import { getTemplates } from "../../services/templates";
import { subscribeConnectivityRestored } from "../../services/appStatus";
import { useFocusedAutoRefresh } from "../../hooks/useFocusedAutoRefresh";
import type { TemplateItem } from "../../types/template";
import { BrandLogo } from "../../components/BrandLogo";
import { UserAccountMenu } from "../../components/UserAccountMenu";
import {
  TemplateCard,
  useStopCardPreviewOnScroll,
} from "../../components/TemplateCard";
import {
  ScrollReveal,
  ScrollRevealProvider,
  useScrollRevealController,
} from "../../components/ScrollReveal";
import { StudioComingSoonModal } from "../../components/StudioComingSoonModal";

export default function TrendsScreen() {
  const params = useLocalSearchParams<{ category?: string; theme?: string }>();
  const urlTheme = params.theme?.trim() || "";

  const [trendingTemplates, setTrendingTemplates] = useState<TemplateItem[]>(
    [],
  );
  const [allTemplates, setAllTemplates] = useState<TemplateItem[]>([]);
  const [homeConfig, setHomeConfig] = useState<HomeConfig | null>(null);
  const [categoryDataLoaded, setCategoryDataLoaded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [selectedCategory, setSelectedCategory] = useState(
    params.category || "All",
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [studioModalOpen, setStudioModalOpen] = useState(false);
  const [studioNavigating, setStudioNavigating] = useState(false);
  const hasLoadedTrendsRef = useRef(false);
  const stopPreviewOnScrollProps = useStopCardPreviewOnScroll();
  const { contextValue: revealContextValue, scrollProps: revealScrollProps } =
    useScrollRevealController(stopPreviewOnScrollProps.onScroll);

  useEffect(() => {
    if (params.category) {
      setSelectedCategory(params.category);
    } else if (!params.category && !urlTheme) {
      setSelectedCategory("All");
    }
  }, [params.category, urlTheme]);

  const loadData = useCallback(async () => {
    try {
      const [trendRes, allRes, configRes] = await Promise.all([
        getTemplates("trending").catch(() => null),
        getTemplates().catch(() => null),
        getHomeConfig().catch(() => null),
      ]);
      if (trendRes?.templates) setTrendingTemplates(trendRes.templates);
      if (allRes?.templates) setAllTemplates(allRes.templates);
      if (configRes) setHomeConfig(configRes);
      if (allRes || configRes) setCategoryDataLoaded(true);
      if (trendRes || allRes || configRes) {
        hasLoadedTrendsRef.current = true;
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusedAutoRefresh(loadData);

  useEffect(() => {
    return subscribeConnectivityRestored(() => {
      if (!hasLoadedTrendsRef.current) {
        void loadData();
      }
    });
  }, [loadData]);

  const spotlight = homeConfig?.spotlight;
  const filterCategories = useMemo(() => {
    const categories = homeConfig
      ? (homeConfig.categories ?? [])
          .filter((category) => category.is_active !== false)
          .sort((a, b) => a.display_order - b.display_order)
          .map((category) => ({
            key: category.target_category,
            label: category.label,
          }))
      : allTemplates.map((template) => ({
          key: template.category,
          label: template.category,
        }));
    const seen = new Set(["all", "trends"]);
    const uniqueCategories = categories.filter((category) => {
      const key = category.key.trim().toLowerCase();
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    return [
      { key: "All", label: "All" },
      { key: "Trends", label: "Trends" },
      ...uniqueCategories,
    ];
  }, [allTemplates, homeConfig]);

  useEffect(() => {
    if (!categoryDataLoaded) return;

    const normalizeCategoryKey = (key: string) => key.trim().toLowerCase();
    const matchingCategory = filterCategories.find(
      (category) =>
        normalizeCategoryKey(category.key) ===
        normalizeCategoryKey(selectedCategory),
    );
    if (!matchingCategory) {
      setSelectedCategory("All");
    } else if (matchingCategory.key.trim() !== selectedCategory) {
      setSelectedCategory(matchingCategory.key.trim());
    }
  }, [categoryDataLoaded, filterCategories, selectedCategory]);

  const spotlightTemplates = useMemo(() => {
    const ids = Array.isArray(spotlight?.template_ids)
      ? spotlight.template_ids
      : [];
    if (ids.length === 0) return [];
    const byId = new Map(allTemplates.map((t) => [t.id, t]));
    return ids
      .map((id) => byId.get(id))
      .filter((t): t is TemplateItem => Boolean(t))
      .slice(0, 5);
  }, [spotlight, allTemplates]);

  const isActiveThemeMode = Boolean(
    urlTheme &&
      spotlight &&
      spotlight.slug?.toLowerCase() === urlTheme.toLowerCase() &&
      spotlightTemplates.length > 0,
  );

  // Matches website frontend/src/app/trends/page.tsx baseTemplates logic
  const baseTemplates = useMemo(() => {
    if (isActiveThemeMode) return spotlightTemplates;
    if (selectedCategory !== "All" && selectedCategory !== "Trends") {
      return allTemplates.length > 0 ? allTemplates : trendingTemplates;
    }
    return trendingTemplates;
  }, [
    isActiveThemeMode,
    spotlightTemplates,
    selectedCategory,
    allTemplates,
    trendingTemplates,
  ]);

  const filtered = useMemo(() => {
    const terms = searchQuery
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);

    return baseTemplates.filter((tpl) => {
      const matchesCategory =
        isActiveThemeMode ||
        selectedCategory.trim().toLowerCase() === "all" ||
        tpl.category.trim().toLowerCase() ===
          selectedCategory.trim().toLowerCase();

      if (!matchesCategory) return false;
      if (terms.length === 0) return true;

      const searchableText = [
        tpl.title,
        tpl.subtitle,
        tpl.tag,
        tpl.category,
        tpl.bpm,
        tpl.audioName,
        tpl.isPremium ? "pro premium" : "free basic",
        ...(tpl.keywords ?? []),
      ]
        .join(" ")
        .toLowerCase();

      return terms.every((term) => searchableText.includes(term));
    });
  }, [baseTemplates, isActiveThemeMode, selectedCategory, searchQuery]);

  type GridEntry =
    | { kind: "template"; item: TemplateItem }
    | { kind: "coming_soon" };

  const gridEntries: GridEntry[] = useMemo(() => {
    if (filtered.length === 0) return [];
    const list: GridEntry[] = filtered.map((item) => ({
      kind: "template",
      item,
    }));
    if (!isActiveThemeMode) {
      list.push({ kind: "coming_soon" });
    }
    return list;
  }, [filtered, isActiveThemeMode]);

  const themePrimary = spotlight?.primary_color || "#10b981";
  const themeSecondary = spotlight?.secondary_color || "#059669";

  const handleClearTheme = () => {
    setSelectedCategory("All");
    setSearchQuery("");
  };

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
      {/* Sticky Header matching website trends/page.tsx */}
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
          <UserAccountMenu compact />
          <Pressable
            onPress={() => setStudioModalOpen(true)}
            style={styles.studioPill}
          >
            <Text style={styles.studioPillText}>Studio</Text>
            <ArrowRight size={12} color="#ffffff" />
          </Pressable>
        </View>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#e11d48" />
          <Text style={styles.loadingText}>Loading trending presets...</Text>
        </View>
      ) : (
        <ScrollRevealProvider value={revealContextValue}>
          <FlatList
            data={gridEntries}
            numColumns={2}
            keyExtractor={(entry, idx) =>
              entry.kind === "template" ? entry.item.id : `coming-soon-${idx}`
            }
            columnWrapperStyle={styles.gridRow}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            onScrollBeginDrag={stopPreviewOnScrollProps.onScrollBeginDrag}
            {...revealScrollProps}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                void loadData();
              }}
              tintColor="#e11d48"
            />
          }
          ListHeaderComponent={
            <View style={styles.listHeader}>
              {isActiveThemeMode && spotlight ? (
                <LinearGradient
                  colors={[themePrimary, themeSecondary]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.themeBannerBorder}
                >
                  <View style={styles.themeBannerInner}>
                    <View
                      style={[
                        styles.themeBannerBadge,
                        {
                          backgroundColor: `${themePrimary}28`,
                          borderColor: `${themePrimary}66`,
                        },
                      ]}
                    >
                      <Sparkles size={11} color={themePrimary} />
                      <Text
                        style={[
                          styles.themeBannerBadgeText,
                          { color: themePrimary },
                        ]}
                      >
                        {spotlight.badge_text} • {spotlightTemplates.length}{" "}
                        Curated Presets
                      </Text>
                    </View>
                    <Text style={styles.themeBannerTitle}>
                      {spotlight.title}
                    </Text>
                    {!!spotlight.subtitle && (
                      <Text style={styles.themeBannerSub}>
                        {spotlight.subtitle}
                      </Text>
                    )}
                    <Pressable
                      onPress={handleClearTheme}
                      style={styles.showAllTrendsBtn}
                    >
                      <X size={13} color="#ffffff" />
                      <Text style={styles.showAllTrendsText}>
                        Show All Trends
                      </Text>
                    </Pressable>
                  </View>
                </LinearGradient>
              ) : (
                <LinearGradient
                  colors={[
                    "rgba(255, 228, 230, 0.45)",
                    "rgba(255, 237, 213, 0.3)",
                    "#FDFDFF",
                  ]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.heroCard}
                >
                  <View style={styles.trendsBadge}>
                    <Flame size={13} color="#e11d48" />
                    <Text style={styles.trendsBadgeText}>
                      Viral Audio Presets ({trendingTemplates.length} Available)
                    </Text>
                  </View>

                  <Text style={styles.title}>
                    {selectedCategory !== "All"
                      ? `${selectedCategory} Templates`
                      : "Trending Audio Templates"}
                  </Text>
                  <Text style={styles.subtitle}>
                    Hand-synced to viral Instagram Reels & TikTok sounds with
                    instant on-device GPU export.
                  </Text>

                  <View style={styles.searchWrap}>
                    <Search size={16} color="#94a3b8" />
                    <TextInput
                      value={searchQuery}
                      onChangeText={setSearchQuery}
                      placeholder="Search products, Christmas, food, BPM..."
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
              )}

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.pillsRow}
              >
                {filterCategories.map((category) => {
                  const active =
                    !isActiveThemeMode &&
                    selectedCategory === category.key;
                  return (
                    <Pressable
                      key={category.key}
                      onPress={() => setSelectedCategory(category.key)}
                      style={[
                        styles.filterPill,
                        active && styles.filterPillActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.filterPillText,
                          active && styles.filterPillTextActive,
                        ]}
                      >
                          {category.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          }
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <Flame size={34} color="#cbd5e1" />
              <Text style={styles.emptyTitle}>
                {selectedCategory !== "All" && !searchQuery.trim()
                  ? `${selectedCategory} templates launching soon`
                  : "No matching trends found"}
              </Text>
              <Text style={styles.emptySub}>
                {selectedCategory !== "All" && !searchQuery.trim()
                  ? "Fresh templates for this category are on the way. Explore all live templates meanwhile."
                  : "Try a different keyword or reset filters."}
              </Text>
              <Pressable onPress={handleClearTheme} style={styles.emptyBtn}>
                <Text style={styles.emptyBtnText}>Show All Templates</Text>
              </Pressable>
            </View>
          }
          renderItem={({ item: entry, index }) => {
            if (entry.kind === "coming_soon") {
              return (
                <ScrollReveal delay={(index % 2) * 55} style={styles.gridItem}>
                  <View style={styles.comingSoonCard}>
                    <View style={styles.comingSoonIcon}>
                      <Clock size={18} color="#f43f5e" />
                    </View>
                    <Text style={styles.comingSoonTitle}>
                      More Trends Coming Soon
                    </Text>
                  </View>
                </ScrollReveal>
              );
            }

            return (
              <ScrollReveal delay={(index % 2) * 55} style={styles.gridItem}>
                <TemplateCard
                  item={entry.item}
                  variant={entry.item.isTrending ? "trending" : "featured"}
                  fullWidth
                  onPress={() =>
                    router.push({
                      pathname: "/editor/[templateId]",
                      params: { templateId: entry.item.id },
                    })
                  }
                />
              </ScrollReveal>
            );
          }}
          />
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
    backgroundColor: "#FDFDFF",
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
  studioPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#0f172a",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  },
  studioPillText: {
    fontSize: 12,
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
  listContent: {
    paddingBottom: 28,
  },
  listHeader: {
    marginBottom: 12,
  },
  heroCard: {
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 14,
    gap: 8,
  },
  trendsBadge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#fff1f2",
    borderWidth: 1,
    borderColor: "#fecdd3",
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
  },
  trendsBadgeText: {
    fontSize: 11.5,
    fontWeight: "700",
    color: "#be123c",
  },
  title: {
    fontSize: 27,
    fontWeight: "900",
    color: "#020617",
    letterSpacing: -0.6,
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 19,
    color: "#475569",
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
  themeBannerBorder: {
    margin: 14,
    borderRadius: 22,
    padding: 1.5,
  },
  themeBannerInner: {
    backgroundColor: "#090D16",
    borderRadius: 20,
    padding: 18,
    gap: 8,
  },
  themeBannerBadge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  themeBannerBadgeText: {
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.6,
    textTransform: "uppercase",
  },
  themeBannerTitle: {
    fontSize: 22,
    fontWeight: "900",
    color: "#ffffff",
  },
  themeBannerSub: {
    fontSize: 12.5,
    color: "#cbd5e1",
  },
  showAllTrendsBtn: {
    marginTop: 4,
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(255, 255, 255, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.2)",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  showAllTrendsText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#ffffff",
  },
  pillsRow: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
    gap: 6,
  },
  filterPill: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    paddingHorizontal: 13,
    paddingVertical: 6.5,
    borderRadius: 999,
  },
  filterPillActive: {
    backgroundColor: "#0f172a",
    borderColor: "#0f172a",
  },
  filterPillText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#475569",
  },
  filterPillTextActive: {
    color: "#ffffff",
  },
  gridRow: {
    paddingHorizontal: 12,
    gap: 10,
    marginBottom: 12,
  },
  gridItem: {
    flex: 1,
    maxWidth: "50%",
  },
  comingSoonCard: {
    flex: 1,
    minHeight: 260,
    borderRadius: 16,
    borderWidth: 2,
    borderStyle: "dashed",
    borderColor: "#fecdd3",
    backgroundColor: "rgba(248, 250, 252, 0.7)",
    padding: 16,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  comingSoonIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "#ffe4e6",
    alignItems: "center",
    justifyContent: "center",
  },
  comingSoonTitle: {
    fontSize: 12.5,
    fontWeight: "900",
    color: "#334155",
    textAlign: "center",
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
    backgroundColor: "#fff1f2",
    borderWidth: 1,
    borderColor: "#ffe4e6",
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 12,
  },
  emptyBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#be123c",
  },
});
