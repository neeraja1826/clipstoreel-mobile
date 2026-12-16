import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  AppState,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { AlertTriangle, RefreshCw, WifiOff, X } from "lucide-react-native";
import {
  checkInternetConnection,
  dismissAppStatusAlert,
  notifyConnectivityRestored,
  retryAppStatusCheck,
  showAppErrorAlert,
  showOfflineAlert,
  subscribeAppStatus,
  type AppStatusAlert,
} from "../services/appStatus";

export const GlobalStatusModal: React.FC = () => {
  const [alert, setAlert] = useState<AppStatusAlert | null>(null);
  const [retrying, setRetrying] = useState(false);
  const [stillOfflineHint, setStillOfflineHint] = useState(false);

  useEffect(() => {
    return subscribeAppStatus((nextAlert) => {
      setAlert(nextAlert);
      setStillOfflineHint(false);
    });
  }, []);

  useEffect(() => {
    let mounted = true;

    const verifyConnection = async () => {
      const online = await checkInternetConnection();
      if (mounted && !online) {
        showOfflineAlert();
      }
    };

    void verifyConnection();

    const appStateSub = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        void verifyConnection();
      }
    });

    let cleanupWindowListeners: (() => void) | undefined;
    if (
      typeof window !== "undefined" &&
      typeof window.addEventListener === "function"
    ) {
      const handleOffline = () => showOfflineAlert();
      const handleOnline = () => {
        void checkInternetConnection().then((ok) => {
          if (ok) notifyConnectivityRestored();
        });
      };
      window.addEventListener("offline", handleOffline);
      window.addEventListener("online", handleOnline);
      cleanupWindowListeners = () => {
        window.removeEventListener("offline", handleOffline);
        window.removeEventListener("online", handleOnline);
      };
    }

    // Catch unexpected unhandled JS errors outside React render lifecycle
    const errorUtils = (
      globalThis as unknown as {
        ErrorUtils?: {
          getGlobalHandler?: () => (err: unknown, isFatal?: boolean) => void;
          setGlobalHandler?: (
            handler: (err: unknown, isFatal?: boolean) => void,
          ) => void;
        };
      }
    ).ErrorUtils;

    let restoreGlobalErrorHandler: (() => void) | undefined;
    if (
      errorUtils &&
      typeof errorUtils.getGlobalHandler === "function" &&
      typeof errorUtils.setGlobalHandler === "function"
    ) {
      const previousHandler = errorUtils.getGlobalHandler();
      errorUtils.setGlobalHandler((err: unknown, isFatal?: boolean) => {
        const msg =
          err instanceof Error && err.message
            ? err.message
            : "An unexpected error occurred.";
        if (!/network request failed|failed to fetch/i.test(msg)) {
          showAppErrorAlert(
            "Something Went Wrong",
            "An unexpected problem occurred. Please try again.",
            msg,
          );
        }
        if ((typeof __DEV__ === "undefined" || __DEV__) && previousHandler) {
          previousHandler(err, isFatal);
        }
      });
      restoreGlobalErrorHandler = () => {
        if (previousHandler) {
          errorUtils.setGlobalHandler?.(previousHandler);
        }
      };
    }

    return () => {
      mounted = false;
      appStateSub.remove();
      cleanupWindowListeners?.();
      restoreGlobalErrorHandler?.();
    };
  }, []);

  const handleRetry = async () => {
    if (retrying) return;
    setRetrying(true);
    setStillOfflineHint(false);
    try {
      const ok = await retryAppStatusCheck();
      if (!ok) {
        setStillOfflineHint(true);
      }
    } finally {
      setRetrying(false);
    }
  };

  const isOffline = alert?.kind === "offline";

  return (
    <Modal
      visible={!!alert}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={dismissAppStatusAlert}
    >
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Pressable
            onPress={dismissAppStatusAlert}
            hitSlop={10}
            style={styles.closeBtn}
            accessibilityLabel="Dismiss popup"
          >
            <X size={18} color="#64748b" />
          </Pressable>

          <LinearGradient
            colors={
              isOffline
                ? ["#fff1f2", "#fef3c7"]
                : ["#fff1f2", "#f3e8ff"]
            }
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.iconCircle}
          >
            {isOffline ? (
              <WifiOff size={28} color="#e11d48" />
            ) : (
              <AlertTriangle size={28} color="#e11d48" />
            )}
          </LinearGradient>

          <View style={styles.badge}>
            <Text style={styles.badgeText}>
              {isOffline ? "NO INTERNET" : "ERROR"}
            </Text>
          </View>

          <Text style={styles.title}>{alert?.title}</Text>
          <Text style={styles.message}>{alert?.message}</Text>

          {stillOfflineHint && (
            <Text style={styles.hintText}>
              Still disconnected. Turn on Wi-Fi or mobile data and try again.
            </Text>
          )}

          {!isOffline && !!alert?.detail && (
            <View style={styles.detailBox}>
              <Text style={styles.detailText} numberOfLines={2}>
                {alert.detail}
              </Text>
            </View>
          )}

          <View style={styles.actions}>
            <Pressable
              onPress={() => void handleRetry()}
              disabled={retrying}
              style={({ pressed }) => [
                styles.retryPress,
                pressed && { opacity: 0.92, transform: [{ scale: 0.985 }] },
              ]}
            >
              <LinearGradient
                colors={["#e11d48", "#7c3aed"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.retryGrad}
              >
                {retrying ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <RefreshCw size={16} color="#FFFFFF" />
                )}
                <Text style={styles.retryText}>
                  {retrying ? "Checking..." : "Try Again"}
                </Text>
              </LinearGradient>
            </Pressable>

            <Pressable
              onPress={dismissAppStatusAlert}
              style={({ pressed }) => [
                styles.dismissBtn,
                pressed && { backgroundColor: "#f1f5f9" },
              ]}
            >
              <Text style={styles.dismissText}>Close</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.58)",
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
    paddingTop: 26,
    paddingBottom: 22,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    shadowColor: "#0f172a",
    shadowOpacity: 0.22,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 10 },
    elevation: 16,
  },
  closeBtn: {
    position: "absolute",
    top: 14,
    right: 14,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#f8fafc",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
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
  hintText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#e11d48",
    textAlign: "center",
    marginBottom: 12,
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
  retryPress: {
    width: "100%",
    borderRadius: 14,
    overflow: "hidden",
  },
  retryGrad: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 13,
    borderRadius: 14,
  },
  retryText: {
    fontSize: 14.5,
    fontWeight: "800",
    color: "#FFFFFF",
  },
  dismissBtn: {
    width: "100%",
    paddingVertical: 11,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  dismissText: {
    fontSize: 13.5,
    fontWeight: "700",
    color: "#475569",
  },
});
