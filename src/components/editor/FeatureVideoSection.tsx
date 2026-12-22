import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { RotateCcw, UploadCloud, Video as VideoIcon } from "lucide-react-native";
import type { TemplateFeatureVideoConfig } from "../../types/template";

type Props = {
  config: TemplateFeatureVideoConfig;
  customUri: string | null;
  onPickVideo: () => void;
  onResetDefault: () => void;
};

export default function FeatureVideoSection({
  config,
  customUri,
  onPickVideo,
  onResetDefault,
}: Props) {
  const isCustom = Boolean(customUri);
  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.iconBox}>
          <VideoIcon size={16} color="#0f766e" />
        </View>
        <View style={styles.meta}>
          <Text style={styles.heading}>{config.heading}</Text>
          <Text style={styles.sub} numberOfLines={1}>
            {isCustom ? "Custom intro video selected" : "Using template default clip"}
          </Text>
        </View>
        {isCustom && (
          <Pressable onPress={onResetDefault} style={styles.resetBtn}>
            <RotateCcw size={12} color="#0f766e" />
            <Text style={styles.resetText}>Reset</Text>
          </Pressable>
        )}
      </View>

      <Pressable onPress={onPickVideo} style={styles.actionBtn}>
        <UploadCloud size={15} color="#ffffff" />
        <Text style={styles.actionText}>
          {isCustom ? config.replaceLabel : config.uploadLabel}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#99f6e4",
    backgroundColor: "#f0fdfa",
    padding: 12,
    gap: 10,
    marginBottom: 10,
  },
  header: { flexDirection: "row", alignItems: "center", gap: 10 },
  iconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: "#ccfbf1",
    alignItems: "center",
    justifyContent: "center",
  },
  meta: { flex: 1 },
  heading: { fontSize: 12.5, fontWeight: "800", color: "#0f172a" },
  sub: { fontSize: 11, color: "#0f766e", marginTop: 1, fontWeight: "600" },
  resetBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#ffffff",
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#99f6e4",
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  resetText: { fontSize: 11, fontWeight: "800", color: "#0f766e" },
  actionBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    borderRadius: 11,
    backgroundColor: "#0f766e",
    paddingVertical: 10,
  },
  actionText: { fontSize: 12, fontWeight: "800", color: "#ffffff" },
});
