import React, { useMemo } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { ArrowRight, LayoutGrid, Sparkles } from "lucide-react-native";
import type { HomeCategory } from "../services/home";
import type { TemplateItem } from "../types/template";
import { ScrollReveal } from "./ScrollReveal";

interface HomeCategoryGridProps {
  categories: HomeCategory[];
  allTemplates: TemplateItem[];
  onSelectCategory: (targetCategory: string) => void;
}

export const HomeCategoryGrid: React.FC<HomeCategoryGridProps> = ({
  categories,
  allTemplates,
  onSelectCategory,
}) => {
  const countsByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const tpl of allTemplates) {
      const key = tpl.category.trim().toLowerCase();
      map.set(key, (map.get(key) ?? 0) + 1);
    }
    return map;
  }, [allTemplates]);

  const activeCategories = useMemo(
    () =>
      categories
        .filter((c) => c.is_active !== false)
        .sort((a, b) => a.display_order - b.display_order)
        .slice(0, 10),
    [categories],
  );

  if (activeCategories.length === 0) return null;

  return (
    <View style={styles.section}>
      <ScrollReveal>
        <View style={styles.header}>
          <View style={styles.headerIcon}>
            <LayoutGrid size={19} color="#7c3aed" />
          </View>
          <View style={styles.headerCopy}>
            <Text style={styles.title}>Explore Templates by Category</Text>
            <Text style={styles.subtitle}>
              Jump straight into curated reel presets built for your niche and style
            </Text>
          </View>
        </View>
      </ScrollReveal>

      <View style={styles.grid}>
        {activeCategories.map((cat, idx) => {
          const count =
            countsByCategory.get(cat.target_category.trim().toLowerCase()) ?? 0;
          const accent = cat.accent_color || "#7c3aed";

          return (
            <ScrollReveal
              key={cat.id}
              delay={Math.min(idx * 45, 280)}
              style={styles.cardWrap}
            >
              <Pressable
                onPress={() => onSelectCategory(cat.target_category)}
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
                colors={["rgba(0,0,0,0.10)", "rgba(0,0,0,0.30)", "rgba(0,0,0,0.85)"]}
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
    </View>
  );
};

const styles = StyleSheet.create({
  section: {
    paddingHorizontal: 14,
    paddingTop: 18,
    paddingBottom: 10,
  },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    marginBottom: 12,
  },
  headerIcon: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: "#faf5ff",
    borderWidth: 1,
    borderColor: "rgba(233,213,255,0.85)",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#0f172a",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  headerCopy: {
    flex: 1,
  },
  title: {
    color: "#020617",
    fontSize: 18,
    fontWeight: "900",
    letterSpacing: -0.4,
  },
  subtitle: {
    color: "#64748b",
    fontSize: 11.5,
    marginTop: 2,
    lineHeight: 16,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 10,
  },
  cardWrap: {
    width: "48.3%",
  },
  card: {
    width: "100%",
    aspectRatio: 16 / 9,
    borderRadius: 16,
    overflow: "hidden",
    justifyContent: "flex-end",
    borderWidth: 1,
    borderColor: "rgba(226,232,240,0.8)",
    shadowColor: "#0f172a",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  cardPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.98 }],
  },
  footer: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: 6,
    padding: 10,
  },
  footerCopy: {
    flex: 1,
    minWidth: 0,
  },
  catLabel: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: -0.2,
  },
  comingSoonRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 2,
  },
  catCount: {
    color: "rgba(255,255,255,0.82)",
    fontSize: 10,
    fontWeight: "600",
    marginTop: 2,
  },
  arrowCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.16,
    shadowRadius: 4,
    elevation: 2,
  },
});
