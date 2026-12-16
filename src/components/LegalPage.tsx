import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { ArrowLeft, FileText } from "lucide-react-native";
import { BrandLogo } from "./BrandLogo";

export type LegalSection = {
  title: string;
  paragraphs: string[];
  bullets?: string[];
};

type Props = {
  title: string;
  eyebrow: string;
  effectiveDate: string;
  highlightTitle: string;
  highlightText: string;
  sections: LegalSection[];
};

export default function LegalPage({
  title,
  eyebrow,
  effectiveDate,
  highlightTitle,
  highlightText,
  sections,
}: Props) {
  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <View style={styles.topbar}>
        <Pressable
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace("/(tabs)")
          }
          style={styles.backBtn}
        >
          <ArrowLeft size={16} color="#3f3f46" />
        </Pressable>
        <BrandLogo size="sm" onPress={() => router.replace("/(tabs)")} />
        <View style={{ width: 34 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.eyebrowPill}>
          <FileText size={12} color="#6366f1" />
          <Text style={styles.eyebrowText}>{eyebrow}</Text>
        </View>

        <Text style={styles.title}>{title}</Text>
        <Text style={styles.effectiveDate}>Last updated: {effectiveDate}</Text>

        <View style={styles.highlightBox}>
          <Text style={styles.highlightTitle}>{highlightTitle}</Text>
          <Text style={styles.highlightText}>{highlightText}</Text>
        </View>

        {sections.map((section, idx) => (
          <View key={idx} style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>{section.title}</Text>
            {section.paragraphs.map((p, pIdx) => (
              <Text key={pIdx} style={styles.paragraph}>
                {p}
              </Text>
            ))}
            {section.bullets?.map((b, bIdx) => (
              <View key={bIdx} style={styles.bulletRow}>
                <View style={styles.bulletDot} />
                <Text style={styles.bulletText}>{b}</Text>
              </View>
            ))}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#ffffff",
  },
  topbar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#e4e4e7",
    backgroundColor: "#ffffff",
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
  content: {
    padding: 18,
    paddingBottom: 40,
    gap: 14,
  },
  eyebrowPill: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#eef2ff",
    borderWidth: 1,
    borderColor: "#c7d2fe",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  eyebrowText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#4338ca",
  },
  title: {
    fontSize: 25,
    fontWeight: "900",
    color: "#09090b",
    letterSpacing: -0.5,
  },
  effectiveDate: {
    fontSize: 12,
    color: "#71717a",
    marginTop: -6,
  },
  highlightBox: {
    backgroundColor: "#eef2ff",
    borderWidth: 1,
    borderColor: "#c7d2fe",
    borderRadius: 16,
    padding: 14,
    gap: 4,
  },
  highlightTitle: {
    fontSize: 13.5,
    fontWeight: "800",
    color: "#312e81",
  },
  highlightText: {
    fontSize: 12.5,
    lineHeight: 18,
    color: "#4338ca",
  },
  sectionCard: {
    backgroundColor: "#fafafa",
    borderWidth: 1,
    borderColor: "#e4e4e7",
    borderRadius: 18,
    padding: 16,
    gap: 8,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: "#09090b",
  },
  paragraph: {
    fontSize: 13,
    lineHeight: 20,
    color: "#3f3f46",
  },
  bulletRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    paddingLeft: 4,
  },
  bulletDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: "#6366f1",
    marginTop: 7,
  },
  bulletText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 19,
    color: "#3f3f46",
  },
});
