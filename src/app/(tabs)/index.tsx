import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import Animated, {
  scrollTo,
  useAnimatedRef,
  useFrameCallback,
  useSharedValue,
} from "react-native-reanimated";
import {
  ArrowRight,
  Bell,
  ChevronRight,
  Compass,
  Menu,
  Sparkles,
  TrendingUp,
  Wand2,
} from "lucide-react-native";
import { useAuth } from "../../context/AuthContext";
import { getHomeConfig, type HomeConfig } from "../../services/home";
import { getTemplates } from "../../services/templates";
import { subscribeConnectivityRestored } from "../../services/appStatus";
import type { TemplateItem } from "../../types/template";
import { BrandLogo } from "../../components/BrandLogo";
import { UserAccountMenu } from "../../components/UserAccountMenu";
import { MobileNavDrawer } from "../../components/MobileNavDrawer";
import { HeroThemeSpotlight } from "../../components/HeroThemeSpotlight";
import {
  TemplateCard,
  useStopCardPreviewOnScroll,
} from "../../components/TemplateCard";
import {
  ScrollReveal,
  ScrollRevealProvider,
  useScrollRevealController,
} from "../../components/ScrollReveal";
import { HomeCategoryGrid } from "../../components/HomeCategoryGrid";
import { HowItWorksVideo } from "../../components/HowItWorksVideo";
import { StudioComingSoonModal } from "../../components/StudioComingSoonModal";
import { IntelEraProductsModal } from "../../components/IntelEraProductsModal";
import { useFocusedAutoRefresh } from "../../hooks/useFocusedAutoRefresh";

export default function HomeScreen() {
  const { width: windowWidth } = useWindowDimensions();
  const card3ColWidth = Math.floor((windowWidth - 28 - 16) / 3);
  const { profile } = useAuth();
  const [homeConfig, setHomeConfig] = useState<HomeConfig | null>(null);
  const [trending, setTrending] = useState<TemplateItem[]>([]);
  const [featured, setFeatured] = useState<TemplateItem[]>([]);
  const [allTemplates, setAllTemplates] = useState<TemplateItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [studioModalOpen, setStudioModalOpen] = useState(false);
  const [studioNavigating, setStudioNavigating] = useState(false);
  const [productsModalOpen, setProductsModalOpen] = useState(false);

  const scrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const hasLoadedHomeRef = useRef(false);
  const stopPreviewOnScrollProps = useStopCardPreviewOnScroll();
  const { contextValue: revealContextValue, scrollProps: revealScrollProps } =
    useScrollRevealController(stopPreviewOnScrollProps.onScroll);
  const catAnimatedRef = useAnimatedRef<Animated.ScrollView>();
  const chipScrollX = useSharedValue(0);
  const chipHalfWidth = useSharedValue(0);
  const chipPaused = useSharedValue(false);
  const chipResumeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const howItWorksYRef = useRef(0);

  const loadHome = useCallback(async () => {
    try {
      const [configRes, trendingRes, featuredRes, allRes] = await Promise.all([
        getHomeConfig().catch(() => null),
        getTemplates("trending").catch(() => null),
        getTemplates("featured").catch(() => null),
        getTemplates().catch(() => null),
      ]);
      if (configRes) setHomeConfig(configRes);
      if (trendingRes?.templates) setTrending(trendingRes.templates);
      if (featuredRes?.templates) setFeatured(featuredRes.templates);
      if (allRes?.templates) setAllTemplates(allRes.templates);
      if (configRes || trendingRes || featuredRes || allRes) {
        hasLoadedHomeRef.current = true;
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusedAutoRefresh(loadHome);

  useEffect(() => {
    return subscribeConnectivityRestored(() => {
      if (!hasLoadedHomeRef.current) {
        void loadHome();
      }
    });
  }, [loadHome]);

  const onRefresh = () => {
    setRefreshing(true);
    void loadHome();
  };

  const spotlight = homeConfig?.spotlight;
  const primaryColor = spotlight?.primary_color || "#10b981";
  const secondaryColor = spotlight?.secondary_color || "#6366f1";

  const spotlightTemplates = useMemo(() => {
    if (homeConfig) {
      if (!spotlight || !spotlight.enabled) return [];
      const ids = Array.isArray(spotlight.template_ids)
        ? spotlight.template_ids
        : [];
      if (ids.length === 0) return [];
      const byId = new Map(allTemplates.map((t) => [t.id, t]));
      return ids
        .map((id) => byId.get(id))
        .filter((t): t is TemplateItem => Boolean(t))
        .slice(0, 5);
    }
    return (trending.length > 0 ? trending : allTemplates).slice(0, 5);
  }, [homeConfig, spotlight, allTemplates, trending]);

  const categoryChips = useMemo(() => {
    const base = (homeConfig?.categories ?? [])
      .filter((c) => c.is_active !== false)
      .sort((a, b) => a.display_order - b.display_order)
      .map((c) => ({
        id: c.id,
        label: c.label,
        target: c.target_category,
        color: c.accent_color || "#7c3aed",
      }));

    if (homeConfig) return base;

    const seen = new Set(base.map((c) => c.target.trim().toLowerCase()));
    for (const tpl of allTemplates) {
      const key = tpl.category.trim().toLowerCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      base.push({
        id: `auto-${key}`,
        label: tpl.category,
        target: tpl.category,
        color: "#e11d48",
      });
    }
    return base;
  }, [homeConfig, allTemplates]);

  const chipLoopItems = useMemo(() => {
    if (categoryChips.length === 0) return [];
    return [...categoryChips, ...categoryChips];
  }, [categoryChips]);

  const frameCallback = useFrameCallback((frameInfo) => {
    "worklet";
    if (chipPaused.value || chipHalfWidth.value <= 20) return;
    const dt = Math.min(50, frameInfo.timeSincePreviousFrame ?? 16.67);
    let nextX = chipScrollX.value + (dt / 1000) * 38;
    if (nextX >= chipHalfWidth.value) {
      nextX -= chipHalfWidth.value;
    }
    chipScrollX.value = nextX;
    scrollTo(catAnimatedRef, Math.floor(nextX), 0, false);
  }, false);

  useEffect(() => {
    frameCallback.setActive(chipLoopItems.length > 0);
    return () => {
      frameCallback.setActive(false);
    };
  }, [chipLoopItems.length, frameCallback]);

  useEffect(() => {
    return () => {
      if (chipResumeTimerRef.current) clearTimeout(chipResumeTimerRef.current);
    };
  }, []);

  const pauseChipsBriefly = () => {
    chipPaused.value = true;
    if (chipResumeTimerRef.current) clearTimeout(chipResumeTimerRef.current);
  };

  const scheduleChipsResume = () => {
    if (chipResumeTimerRef.current) clearTimeout(chipResumeTimerRef.current);
    chipResumeTimerRef.current = setTimeout(() => {
      chipPaused.value = false;
    }, 900);
  };

  const isPro = Boolean(
    profile && profile.plan_tier && profile.plan_tier !== "basic",
  );
  const isAdmin = profile?.role === "admin";

  const openTemplate = (item: TemplateItem) => {
    router.push({
      pathname: "/editor/[templateId]",
      params: { templateId: item.id },
    });
  };

  const handleContinueStudio = () => {
    setStudioNavigating(true);
    setTimeout(() => {
      setStudioModalOpen(false);
      setStudioNavigating(false);
      router.push("/studio");
    }, 180);
  };

  const scrollToHowItWorks = () => {
    setDrawerOpen(false);
    setTimeout(() => {
      scrollRef.current?.scrollTo({
        y: Math.max(0, howItWorksYRef.current - 20),
        animated: true,
      });
    }, 120);
  };

  return (
    <SafeAreaView style={styles.safeRoot} edges={["top"]}>
      {/* Sticky Glass Header matching website */}
      <View style={styles.navbar}>
        <View style={styles.navLeft}>
          <Pressable
            onPress={() => setDrawerOpen(true)}
            style={styles.menuBtn}
            accessibilityLabel="Open navigation menu"
          >
            <Menu size={20} color="#18181b" />
          </Pressable>
          <BrandLogo
            size="sm"
            showProBadge={isPro || isAdmin}
            onPress={() => scrollRef.current?.scrollTo({ y: 0, animated: true })}
          />
        </View>

        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Pressable
            onPress={() => router.push("/notifications")}
            style={{
              width: 32,
              height: 32,
              borderRadius: 16,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: "#f4f4f5",
            }}
            accessibilityLabel="Open notifications"
          >
            <Bell size={15} color="#18181b" />
          </Pressable>
          <UserAccountMenu compact />
        </View>
      </View>

      <ScrollRevealProvider value={revealContextValue}>
        <ScrollView
          ref={scrollRef}
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          onScrollBeginDrag={stopPreviewOnScrollProps.onScrollBeginDrag}
          {...revealScrollProps}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#e11d48"
          />
        }
      >
        {/* Ambient Hero Backdrop */}
        <View style={styles.heroBackdropWrap}>
          <LinearGradient
            colors={[
              `${primaryColor}18`,
              `${secondaryColor}12`,
              "rgba(255, 255, 255, 0)",
            ]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.ambientGlow}
          />

          {/* Category Chips Bar (Announcement-bar dark gradient + UI-thread smooth auto & manual scroll) */}
          {chipLoopItems.length > 0 && (
            <LinearGradient
              colors={
                isPro || isAdmin
                  ? ["#0f172a", "#312e81", "#0f172a"]
                  : ["#09090b", "#4c1d95", "#09090b"]
              }
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.catChipsBar}
            >
              <Animated.ScrollView
                ref={catAnimatedRef}
                horizontal
                showsHorizontalScrollIndicator={false}
                scrollEventThrottle={16}
                decelerationRate="normal"
                onContentSizeChange={(width) => {
                  chipHalfWidth.value = width / 2;
                }}
                onScroll={(e) => {
                  if (chipPaused.value) {
                    const x = e.nativeEvent.contentOffset.x;
                    chipScrollX.value =
                      chipHalfWidth.value > 20 ? x % chipHalfWidth.value : x;
                  }
                }}
                onScrollBeginDrag={pauseChipsBriefly}
                onScrollEndDrag={scheduleChipsResume}
                onMomentumScrollEnd={scheduleChipsResume}
                contentContainerStyle={styles.catChipsRow}
              >
                {chipLoopItems.map((chip, idx) => (
                  <Pressable
                    key={`${chip.id}-${idx}`}
                    onPress={() =>
                      router.push({
                        pathname: "/(tabs)/templates",
                        params: { category: chip.target },
                      })
                    }
                    style={({ pressed }) => [
                      styles.catChip,
                      pressed && styles.pressed,
                    ]}
                  >
                    <View
                      style={[
                        styles.catChipDot,
                        { backgroundColor: chip.color },
                      ]}
                    />
                    <Text style={styles.catChipText}>{chip.label}</Text>
                  </Pressable>
                ))}
              </Animated.ScrollView>
            </LinearGradient>
          )}

          {/* Hero Spotlight Card Carousel */}
          {spotlightTemplates.length > 0 && (
            <ScrollReveal distance={16} initialScale={0.92}>
              <View style={styles.spotlightWrap}>
                <HeroThemeSpotlight
                  items={spotlightTemplates}
                  title={spotlight?.title || "Viral Templates"}
                  subtitle={
                    spotlight?.subtitle ||
                    "Auto-synced cuts, beat drops, and trending aesthetics."
                  }
                  badgeText={spotlight?.badge_text || "SPOTLIGHT"}
                  primaryColor={primaryColor}
                  secondaryColor={secondaryColor}
                  cycleSeconds={spotlight?.cycle_seconds || 4}
                  ambientIntensity={spotlight?.ambient_intensity || "medium"}
                  onPressTheme={() => {
                    if (
                      spotlight?.redirect_mode === "category" &&
                      spotlight?.redirect_category
                    ) {
                      router.push({
                        pathname: "/(tabs)/templates",
                        params: { category: spotlight.redirect_category },
                      });
                    } else if (spotlight?.slug) {
                      router.push({
                        pathname: "/(tabs)/templates",
                        params: { theme: spotlight.slug },
                      });
                    } else {
                      router.push("/(tabs)/templates");
                    }
                  }}
                  onSelectTemplate={openTemplate}
                />
              </View>
            </ScrollReveal>
          )}
        </View>

        {loading ? (
          <View style={styles.loadingBlock}>
            <ActivityIndicator size="large" color="#e11d48" />
            <Text style={styles.loadingText}>Loading viral templates...</Text>
          </View>
        ) : (
          <>
            {/* Trending Templates Section (3 in a row x 2 rows = 6 cards) */}
            <View style={styles.section}>
              <ScrollReveal>
                <View style={styles.sectionHeaderWrap}>
                  <View style={styles.sectionTitleRow}>
                    <Text style={styles.sectionTitle}>Trending Templates</Text>
                    <TrendingUp size={17} color="#e11d48" />
                  </View>

                  <View style={styles.sectionSubRow}>
                    <Text style={styles.sectionSubtitle}>
                      Tap play to preview with audio • Tap Use to customize
                    </Text>
                    <Pressable
                      onPress={() => router.push("/(tabs)/templates")}
                      style={styles.viewAllBtn}
                    >
                      <Text style={styles.viewAllText}>
                        View all{trending.length > 0 ? ` ${trending.length}` : ""}
                      </Text>
                      <ChevronRight size={14} color="#e11d48" />
                    </Pressable>
                  </View>
                </View>
              </ScrollReveal>

              <View style={styles.grid3RowWrap}>
                {trending.slice(0, 6).map((item, idx) => (
                  <ScrollReveal
                    key={`trend-${item.id}`}
                    delay={idx * 55}
                    distance={22}
                    initialScale={0.88}
                    threshold={36}
                    style={{ width: card3ColWidth }}
                  >
                    <TemplateCard
                      item={item}
                      variant="trending"
                      compactMobile
                      fullWidth
                      onPress={() => openTemplate(item)}
                    />
                  </ScrollReveal>
                ))}
              </View>

              <ScrollReveal delay={120}>
                <Pressable
                  onPress={() => router.push("/(tabs)/templates")}
                  style={styles.mobileExploreRose}
                >
                  <Text style={styles.mobileExploreRoseText}>
                    Explore All {trending.length > 0 ? `${trending.length} ` : ""}Trending Templates
                  </Text>
                  <ArrowRight size={14} color="#be123c" />
                </Pressable>
              </ScrollReveal>
            </View>

            {/* Featured Templates Section (3 in a row x 2 rows = 6 cards) */}
            <View style={styles.section}>
              <ScrollReveal>
                <View style={styles.sectionHeaderWrap}>
                  <View style={styles.sectionTitleRow}>
                    <Text style={styles.sectionTitle}>Featured Templates</Text>
                    <Compass size={17} color="#7c3aed" />
                  </View>

                  <View style={styles.sectionSubRow}>
                    <Text style={styles.sectionSubtitle}>
                      Tap play to preview with audio • Tap Use to customize
                    </Text>
                    <Pressable
                      onPress={() => router.push("/(tabs)/featured")}
                      style={styles.viewAllBtn}
                    >
                      <Text style={[styles.viewAllText, { color: "#7c3aed" }]}>
                        View all{featured.length > 0 ? ` ${featured.length}` : ""}
                      </Text>
                      <ChevronRight size={14} color="#7c3aed" />
                    </Pressable>
                  </View>
                </View>
              </ScrollReveal>

              <View style={styles.grid3RowWrap}>
                {featured.slice(0, 6).map((item, idx) => (
                  <ScrollReveal
                    key={`feat-${item.id}`}
                    delay={idx * 55}
                    distance={22}
                    initialScale={0.88}
                    threshold={36}
                    style={{ width: card3ColWidth }}
                  >
                    <TemplateCard
                      item={item}
                      variant="featured"
                      compactMobile
                      fullWidth
                      onPress={() => openTemplate(item)}
                    />
                  </ScrollReveal>
                ))}
              </View>

              <ScrollReveal delay={120}>
                <Pressable
                  onPress={() => router.push("/(tabs)/featured")}
                  style={styles.mobileExploreViolet}
                >
                  <Text style={styles.mobileExploreVioletText}>
                    Explore All {featured.length > 0 ? `${featured.length} ` : ""}Featured Templates
                  </Text>
                  <ArrowRight size={14} color="#6d28d9" />
                </Pressable>
              </ScrollReveal>
            </View>

            {/* Browse by Niche / HomeCategoryGrid */}
            <HomeCategoryGrid
              categories={homeConfig?.categories ?? []}
              allTemplates={allTemplates}
              onSelectCategory={(targetCategory) =>
                router.push({
                  pathname: "/(tabs)/templates",
                  params: { category: targetCategory },
                })
              }
            />
          </>
        )}

        {/* How It Works Demo Section */}
        <View
          onLayout={(e) => {
            howItWorksYRef.current = e.nativeEvent.layout.y;
          }}
          style={styles.howItWorksWrap}
        >
          <HowItWorksVideo />
        </View>

        {/* Full Customization Studio Callout Card */}
        <ScrollReveal>
          <LinearGradient
            colors={["#09090b", "#18181b", "#312e81"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.studioCallout}
          >
            <View style={styles.studioBadge}>
              <Wand2 size={12} color="#c4b5fd" />
              <Text style={styles.studioBadgeText}>PRO CREATOR MODE</Text>
            </View>
            <Text style={styles.studioTitle}>Full Customization Studio</Text>
            <Text style={styles.studioDesc}>
              Build a custom beat-synced sequence from scratch: mix shots,
              choose camera combos, pick music tracks, and export 1080p MP4.
            </Text>
            <Pressable
              onPress={() => setStudioModalOpen(true)}
              style={({ pressed }) => [
                styles.studioCtaBtn,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.studioCtaText}>Launch Studio</Text>
              <ArrowRight size={15} color="#09090b" />
            </Pressable>
          </LinearGradient>
        </ScrollReveal>
        </ScrollView>
      </ScrollRevealProvider>

      <MobileNavDrawer
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        onOpenStudio={() => setStudioModalOpen(true)}
        onOpenProducts={() => setProductsModalOpen(true)}
        onScrollToHowItWorks={scrollToHowItWorks}
      />

      <StudioComingSoonModal
        isOpen={studioModalOpen}
        onClose={() => setStudioModalOpen(false)}
        onContinueToStudio={handleContinueStudio}
        isNavigating={studioNavigating}
      />

      <IntelEraProductsModal
        isOpen={productsModalOpen}
        onClose={() => setProductsModalOpen(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeRoot: {
    flex: 1,
    backgroundColor: "#ffffff",
  },
  navbar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: "rgba(255, 255, 255, 0.94)",
    borderBottomWidth: 1,
    borderBottomColor: "#e4e4e7",
  },
  navLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  menuBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "#f4f4f5",
    borderWidth: 1,
    borderColor: "#e4e4e7",
    alignItems: "center",
    justifyContent: "center",
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 84,
  },
  heroBackdropWrap: {
    position: "relative",
    paddingBottom: 12,
  },
  ambientGlow: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  catChipsBar: {
    width: "100%",
    paddingVertical: 4,
  },
  catChipsRow: {
    paddingHorizontal: 14,
    gap: 8,
    alignItems: "center",
  },
  catChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(255, 255, 255, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.24)",
    paddingHorizontal: 11,
    paddingVertical: 3.5,
    borderRadius: 999,
  },
  catChipDot: {
    width: 6.5,
    height: 6.5,
    borderRadius: 4,
  },
  catChipText: {
    fontSize: 12,
    lineHeight: 15,
    fontWeight: "700",
    color: "#ffffff",
  },
  spotlightWrap: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  loadingBlock: {
    paddingVertical: 40,
    alignItems: "center",
    gap: 10,
  },
  loadingText: {
    fontSize: 13,
    color: "#71717a",
    fontWeight: "600",
  },
  section: {
    marginTop: 18,
  },
  sectionHeaderWrap: {
    paddingHorizontal: 14,
    marginBottom: 12,
    gap: 3,
  },
  sectionTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  sectionTitle: {
    fontSize: 19,
    fontWeight: "900",
    color: "#09090b",
    letterSpacing: -0.4,
  },
  sectionSubRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  sectionSubtitle: {
    fontSize: 11.5,
    color: "#64748b",
  },
  viewAllBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    paddingVertical: 2,
  },
  viewAllText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#e11d48",
  },
  grid3RowWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    paddingHorizontal: 14,
  },
  mobileExploreRose: {
    marginHorizontal: 14,
    marginTop: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#fff1f2",
    borderWidth: 1,
    borderColor: "#fecdd3",
    borderRadius: 12,
    paddingVertical: 10,
  },
  mobileExploreRoseText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#be123c",
  },
  mobileExploreViolet: {
    marginHorizontal: 14,
    marginTop: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#f5f3ff",
    borderWidth: 1,
    borderColor: "#ddd6fe",
    borderRadius: 12,
    paddingVertical: 10,
  },
  mobileExploreVioletText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#6d28d9",
  },
  howItWorksWrap: {
    marginTop: 4,
  },
  studioCallout: {
    marginHorizontal: 14,
    marginTop: 10,
    borderRadius: 24,
    padding: 20,
    gap: 10,
    borderWidth: 1,
    borderColor: "rgba(139, 92, 246, 0.35)",
  },
  studioBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    alignSelf: "flex-start",
    backgroundColor: "rgba(139, 92, 246, 0.2)",
    borderWidth: 1,
    borderColor: "rgba(196, 181, 253, 0.3)",
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: 999,
  },
  studioBadgeText: {
    fontSize: 10,
    fontWeight: "800",
    color: "#ddd6fe",
    letterSpacing: 0.6,
  },
  studioTitle: {
    fontSize: 20,
    fontWeight: "900",
    color: "#ffffff",
  },
  studioDesc: {
    fontSize: 12.5,
    lineHeight: 18,
    color: "#cbd5e1",
  },
  studioCtaBtn: {
    marginTop: 4,
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    backgroundColor: "#ffffff",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
  },
  studioCtaText: {
    fontSize: 13,
    fontWeight: "800",
    color: "#09090b",
  },
  pressed: {
    opacity: 0.9,
    transform: [{ scale: 0.98 }],
  },
});
