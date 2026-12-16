import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { AlertTriangle, Home, RefreshCw } from "lucide-react-native";

interface Props {
  children: React.ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class AppErrorBoundary extends React.Component<Props, State> {
  state: State = {
    hasError: false,
    errorMessage: "",
  };

  static getDerivedStateFromError(error: unknown): State {
    return {
      hasError: true,
      errorMessage:
        error instanceof Error && error.message
          ? error.message
          : "An unexpected error occurred.",
    };
  }

  componentDidCatch(error: unknown) {
    console.error("AppErrorBoundary caught error:", error);
  }

  private handleRetry = () => {
    this.setState({ hasError: false, errorMessage: "" });
  };

  private handleGoHome = () => {
    this.setState({ hasError: false, errorMessage: "" }, () => {
      try {
        router.replace("/(tabs)");
      } catch {
        // ignore if router is not mounted yet
      }
    });
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <LinearGradient
            colors={["#fff1f2", "#f3e8ff"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.iconCircle}
          >
            <AlertTriangle size={30} color="#e11d48" />
          </LinearGradient>

          <View style={styles.badge}>
            <Text style={styles.badgeText}>SOMETHING WENT WRONG</Text>
          </View>

          <Text style={styles.title}>Oops, Something Broke</Text>
          <Text style={styles.message}>
            We ran into an unexpected issue on this screen. Try reloading or
            returning to Home.
          </Text>

          {!!this.state.errorMessage && (
            <View style={styles.detailBox}>
              <Text style={styles.detailText} numberOfLines={3}>
                {this.state.errorMessage}
              </Text>
            </View>
          )}

          <View style={styles.actions}>
            <Pressable
              onPress={this.handleRetry}
              style={({ pressed }) => [
                styles.primaryPress,
                pressed && { opacity: 0.92 },
              ]}
            >
              <LinearGradient
                colors={["#e11d48", "#7c3aed"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.primaryGrad}
              >
                <RefreshCw size={16} color="#FFFFFF" />
                <Text style={styles.primaryText}>Try Again</Text>
              </LinearGradient>
            </Pressable>

            <Pressable
              onPress={this.handleGoHome}
              style={({ pressed }) => [
                styles.secondaryBtn,
                pressed && { backgroundColor: "#f1f5f9" },
              ]}
            >
              <Home size={15} color="#475569" />
              <Text style={styles.secondaryText}>Go Home</Text>
            </Pressable>
          </View>
        </View>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "#f8fafc",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  card: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    paddingHorizontal: 22,
    paddingVertical: 26,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    shadowColor: "#0f172a",
    shadowOpacity: 0.12,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
  },
  iconCircle: {
    width: 66,
    height: 66,
    borderRadius: 33,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(225, 29, 72, 0.16)",
    marginBottom: 12,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: "#fff1f2",
    borderWidth: 1,
    borderColor: "rgba(254, 205, 211, 0.9)",
    marginBottom: 8,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.8,
    color: "#e11d48",
  },
  title: {
    fontSize: 19,
    fontWeight: "800",
    color: "#0f172a",
    textAlign: "center",
    marginBottom: 6,
  },
  message: {
    fontSize: 13.5,
    lineHeight: 20,
    color: "#475569",
    textAlign: "center",
    marginBottom: 14,
  },
  detailBox: {
    width: "100%",
    backgroundColor: "#f8fafc",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 16,
  },
  detailText: {
    fontSize: 11.5,
    color: "#64748b",
    textAlign: "center",
  },
  actions: {
    width: "100%",
    gap: 8,
  },
  primaryPress: {
    width: "100%",
    borderRadius: 14,
    overflow: "hidden",
  },
  primaryGrad: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 13,
    borderRadius: 14,
  },
  primaryText: {
    fontSize: 14.5,
    fontWeight: "800",
    color: "#FFFFFF",
  },
  secondaryBtn: {
    width: "100%",
    flexDirection: "row",
    gap: 7,
    paddingVertical: 11,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  secondaryText: {
    fontSize: 13.5,
    fontWeight: "700",
    color: "#475569",
  },
});
