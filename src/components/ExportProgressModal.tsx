import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

type Props = {
  visible: boolean;
  progress: number;
  resolution: string;
  dimensions: string;
  onCancel: () => void;
  cancelDisabled?: boolean;
};

export default function ExportProgressModal({
  visible,
  progress,
  resolution,
  dimensions,
  onCancel,
  cancelDisabled = false,
}: Props) {
  const percent = Math.max(0, Math.min(100, Math.round(progress)));

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => undefined}
    >
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <ActivityIndicator size="large" color="#7c3aed" />
          <Text style={styles.title}>Exporting your video</Text>
          <Text style={styles.resolution}>
            {resolution} · {dimensions}
          </Text>
          <Text style={styles.percent}>{percent}%</Text>
          <View
            style={styles.progressTrack}
            accessibilityRole="progressbar"
            accessibilityValue={{ min: 0, max: 100, now: percent }}
          >
            <View style={[styles.progressFill, { width: `${percent}%` }]} />
          </View>
          <Text style={styles.hint}>Keep the app open while export finishes.</Text>
          <Pressable
            onPress={onCancel}
            disabled={cancelDisabled}
            style={[styles.cancelButton, cancelDisabled && styles.cancelDisabled]}
            accessibilityRole="button"
            accessibilityLabel="Cancel video export"
          >
            <Text style={styles.cancelText}>Cancel export</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(9, 9, 11, 0.72)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  card: {
    width: "100%",
    maxWidth: 360,
    alignItems: "center",
    gap: 12,
    padding: 24,
    borderRadius: 22,
    backgroundColor: "#FFFFFF",
  },
  title: {
    marginTop: 4,
    color: "#18181B",
    fontSize: 19,
    fontWeight: "800",
  },
  resolution: {
    color: "#52525B",
    fontSize: 13,
    fontWeight: "700",
  },
  percent: {
    marginTop: 4,
    color: "#7C3AED",
    fontSize: 28,
    fontWeight: "900",
  },
  progressTrack: {
    width: "100%",
    height: 9,
    overflow: "hidden",
    borderRadius: 999,
    backgroundColor: "#E4E4E7",
  },
  progressFill: {
    height: "100%",
    borderRadius: 999,
    backgroundColor: "#7C3AED",
  },
  hint: {
    color: "#71717A",
    fontSize: 12,
    textAlign: "center",
  },
  cancelButton: {
    width: "100%",
    alignItems: "center",
    marginTop: 4,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: "#FEF2F2",
  },
  cancelDisabled: {
    opacity: 0.5,
  },
  cancelText: {
    color: "#B91C1C",
    fontSize: 13,
    fontWeight: "800",
  },
});
