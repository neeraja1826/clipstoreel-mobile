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
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  ArrowLeft,
  ArrowRight,
  Search,
  Sparkles,
  Wand2,
  X,
} from "lucide-react-native";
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

export default function FeaturedScreen() {
  const [templates, setTemplates] = useState<TemplateItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [selectedCategory, setSelectedCategory] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [studioModalOpen, setStudioModalOpen] = useState(false);
  const [studioNavigating, setStudioNavigating] = useState(false);
  const hasLoadedFeaturedRef = useRef(false);
  const stopPreviewOnScrollProps = useStopCardPreviewOnScroll();
  const { contextValue: revealContextValue, scrollProps: revealScrollProps } =
    useScrollRevealController(stopPreviewOnScrollProps.onScroll);

  const loadFeatured = useCallback(async () => {
    try {
      const res = await getTemplates("featured").catch(() => null);
      if (res?.templates) {
        setTemplates(res.templates);
        hasLoadedFeaturedRef.current = true;
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusedAutoRefresh(loadFeatured);

  useEffect(() => {
    return subscribeConnectivityRestored(() => {
      if (!hasLoadedFeaturedRef.current) {
        void loadFeatured();
      }
    });
  }, [loadFeatured]);

  const categories = useMemo(() => {
    const set = new Set<string>(["All"]);
    templates.forEach((t) => {
      if (t.category) set.add(t.category);
    });
    return Array.from(set);
  }, [templates]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const cat = selectedCategory.toLowerCase();

    return templates.filter((item) => {
      const catMatch = cat === "all" || item.category.toLowerCase() === cat;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.audioName.toLowerCase().includes(q) ||
        item.keywords.some((k) => k.toLowerCase().includes(q))
      );
    });
  }, [templates, selectedCategory, searchQuery]);

  type GridEntry =
    | { kind: "template"; item: TemplateItem }
    | { kind: "coming_soon" };

  const gridEntries: GridEntry[] = useMemo(
    () => [
      ...filtered.map((item) => ({ kind: "template" as const, item })),
      { kind: "coming_soon" as const },
    ],
    [filtered],
  );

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
          <BrandLogo
            size="sm"
            onPress={() => router.replace("/(tabs)")}
          />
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
          <Text style={styles.loadingText}>Loading featured templates...</Text>
        </View>
      ) : (
        <ScrollRevealProvider value={revealContextValue}>
          <FlatList
            data={gridEntries}
            numColumns={2}
            keyExtractor={(entry, idx) =>
              entry.kind === "template" ? entry.item.id : `feat-soon-${idx}`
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
                void loadFeatured();
              }}
              tintColor="#7c3aed"
            />
          }
          ListHeaderComponent={
            <View style={styles.listHeader}>
              <LinearGradient
                colors={["rgba(124, 58, 237, 0.12)", "rgba(99, 102, 241, 0.08)", "#ffffff"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.heroCard}
              >
                <View style={styles.badgeRow}>
                  <View style={styles.featuredBadge}>
                    <Sparkles size={12} color="#7c3aed" />
                    <Text style={styles.featuredBadgeText}>
                      Featured Curations
                    </Text>
                  </View>
                  <View style={styles.countPill}>
                    <Text style={styles.countPillText}>
                      {filtered.length} templates
                    </Text>
                  </View>
                </View>

                <Text style={styles.title}>Curated Viral Templates</Text>
                <Text style={styles.subtitle}>
                  Handcrafted templates with designer transitions, music cues &
                  brand outros.
                </Text>

                <View style={styles.searchWrap}>
                  <Search size={16} color="#71717a" />
                  <TextInput
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                    placeholder="Search featured styles, moods..."
                    placeholderTextColor="#a1a1aa"
                    style={styles.searchInput}
                  />
                  {searchQuery.length > 0 && (
                    <Pressable onPress={() => setSearchQuery("")}>
                      <X size={15} color="#71717a" />
                    </Pressable>
                  )}
                </View>
              </LinearGradient>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.pillsRow}
              >
                {categories.map((cat) => {
                  const active = selectedCategory === cat;
                  return (
                    <Pressable
                      key={cat}
                      onPress={() => setSelectedCategory(cat)}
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
                        {cat}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          }
          renderItem={({ item: entry, index }) => {
            if (entry.kind === "coming_soon") {
              return (
                <ScrollReveal delay={(index % 2) * 55} style={styles.gridItem}>
                  <Pressable
                    onPress={() => setStudioModalOpen(true)}
                    style={styles.comingSoonCard}
                  >
                    <View style={styles.comingSoonIcon}>
                      <Wand2 size={20} color="#7c3aed" />
                    </View>
                    <Text style={styles.comingSoonTitle}>
                      More Featured Soon
                    </Text>
                    <Text style={styles.comingSoonSub}>
                      Need custom choreography? Build one in Custom Studio.
                    </Text>
                  </Pressable>
                </ScrollReveal>
              );
            }

            return (
              <ScrollReveal delay={(index % 2) * 55} style={styles.gridItem}>
                <TemplateCard
                  item={entry.item}
                  variant="featured"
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
  listContent: {
    paddingBottom: 28,
  },
  listHeader: {
    marginBottom: 12,
  },
  heroCard: {
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 14,
    gap: 8,
  },
  badgeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  featuredBadge: {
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
  featuredBadgeText: {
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
    marginTop: 6,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e4e4e7",
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    color: "#09090b",
    paddingVertical: 0,
  },
  pillsRow: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 8,
  },
  filterPill: {
    backgroundColor: "#f4f4f5",
    borderWidth: 1,
    borderColor: "#e4e4e7",
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
  },
  filterPillActive: {
    backgroundColor: "#09090b",
    borderColor: "#09090b",
  },
  filterPillText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#52525b",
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
    borderRadius: 20,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: "#d4d4d8",
    backgroundColor: "#fafafa",
    padding: 16,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  comingSoonIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: "#f5f3ff",
    borderWidth: 1,
    borderColor: "#ddd6fe",
    alignItems: "center",
    justifyContent: "center",
  },
  comingSoonTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: "#09090b",
    textAlign: "center",
  },
  comingSoonSub: {
    fontSize: 11.5,
    lineHeight: 16,
    color: "#71717a",
    textAlign: "center",
  },
});
