import React, { useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import Svg, { Path } from "react-native-svg";
import { ShieldCheck, Sparkles, X } from "lucide-react-native";
import { useAuth } from "../context/AuthContext";
import { CLIPSTOREEL_LEGAL_URLS } from "../constants/legalUrls";

interface AuthGateModalProps {
  isOpen: boolean;
  onClose: () => void;
  templateTitle?: string;
}

export const AuthGateModal: React.FC<AuthGateModalProps> = ({
  isOpen,
  onClose,
  templateTitle,
}) => {
  const { signInWithGoogle } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleGoogleClick = async () => {
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await signInWithGoogle();
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Unable to sign in with Google.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      visible={isOpen}
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (!submitting) onClose();
      }}
    >
      <Pressable
        style={styles.backdrop}
        onPress={() => {
          if (!submitting) onClose();
        }}
      >
        <Pressable onPress={(e) => e.stopPropagation()} style={styles.card}>
          <Pressable
            disabled={submitting}
            onPress={onClose}
            style={styles.closeBtn}
            accessibilityLabel="Close"
          >
            <X size={16} color="#94a3b8" />
          </Pressable>

          <LinearGradient
            colors={["#7c3aed", "#ec4899"]}
            start={{ x: 0, y: 1 }}
            end={{ x: 1, y: 0 }}
            style={styles.iconBox}
          >
            <Sparkles size={24} color="#FFFFFF" />
          </LinearGradient>

          <Text style={styles.title}>Sign in to Customize This Template</Text>
          <Text style={styles.subtitle}>
            Continue with Google to upload your media, add a Brand Outro, and
            export{" "}
            <Text style={styles.bold}>
              {templateTitle ? templateTitle : "your reel"}
            </Text>{" "}
            for free.
          </Text>

          {errorMsg && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{errorMsg}</Text>
            </View>
          )}

          <Pressable
            disabled={submitting}
            onPress={handleGoogleClick}
            style={({ pressed }) => [
              styles.googleBtn,
              submitting && styles.disabled,
              pressed && styles.pressed,
            ]}
          >
            {submitting ? (
              <>
                <ActivityIndicator size="small" color="#FFFFFF" />
                <Text style={styles.googleText}>Redirecting to Google...</Text>
              </>
            ) : (
              <>
                <Svg width={16} height={16} viewBox="0 0 24 24">
                  <Path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                  />
                  <Path
                    fill="#34A853"
                    d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
                  />
                  <Path
                    fill="#FBBC05"
                    d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z"
                  />
                  <Path
                    fill="#EA4335"
                    d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                  />
                </Svg>
                <Text style={styles.googleText}>Continue with Google</Text>
              </>
            )}
          </Pressable>

          <Pressable
            onPress={() => {
              onClose();
              router.push("/(auth)/login");
            }}
            style={styles.emailAltBtn}
          >
            <Text style={styles.emailAltText}>Sign in with Email instead</Text>
          </Pressable>

          <View style={styles.shieldRow}>
            <ShieldCheck size={14} color="#10b981" />
            <Text style={styles.shieldText}>
              100% on-device rendering • Media never leaves your device
            </Text>
          </View>

          <Text style={styles.legalText}>
            By continuing, you agree to our{" "}
            <Text
              onPress={() => {
                onClose();
                void Linking.openURL(CLIPSTOREEL_LEGAL_URLS.terms);
              }}
              style={styles.legalLink}
            >
              Terms
            </Text>{" "}
            &amp;{" "}
            <Text
              onPress={() => {
                onClose();
                void Linking.openURL(CLIPSTOREEL_LEGAL_URLS.privacy);
              }}
              style={styles.legalLink}
            >
              Privacy Policy
            </Text>
            .
          </Text>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(2,6,23,0.65)",
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
  },
  card: {
    width: "100%",
    maxWidth: 360,
    borderRadius: 24,
    backgroundColor: "#FFFFFF",
    padding: 24,
    borderWidth: 1,
    borderColor: "#f1f5f9",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.25,
    shadowRadius: 30,
    elevation: 18,
  },
  closeBtn: {
    position: "absolute",
    top: 14,
    right: 14,
    padding: 6,
    borderRadius: 999,
  },
  iconBox: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignSelf: "center",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  title: {
    color: "#020617",
    fontSize: 17,
    fontWeight: "900",
    textAlign: "center",
  },
  subtitle: {
    marginTop: 6,
    marginBottom: 20,
    color: "#64748b",
    fontSize: 12,
    lineHeight: 18,
    textAlign: "center",
  },
  bold: { color: "#334155", fontWeight: "800" },
  errorBox: {
    marginBottom: 14,
    borderRadius: 12,
    backgroundColor: "#fef2f2",
    borderWidth: 1,
    borderColor: "#fecaca",
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  errorText: {
    color: "#b91c1c",
    fontSize: 11,
    fontWeight: "600",
    textAlign: "center",
  },
  googleBtn: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    backgroundColor: "#020617",
    paddingVertical: 14,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  googleText: { color: "#FFFFFF", fontSize: 12.5, fontWeight: "800" },
  emailAltBtn: {
    marginTop: 10,
    alignItems: "center",
    paddingVertical: 6,
  },
  emailAltText: {
    color: "#7c3aed",
    fontSize: 11.5,
    fontWeight: "700",
  },
  shieldRow: {
    marginTop: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
  },
  shieldText: { color: "#94a3b8", fontSize: 10 },
  legalText: {
    marginTop: 10,
    color: "#94a3b8",
    fontSize: 10,
    textAlign: "center",
  },
  legalLink: { textDecorationLine: "underline", color: "#475569" },
  disabled: { opacity: 0.6 },
  pressed: { opacity: 0.85 },
});
