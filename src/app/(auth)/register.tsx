import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Link, router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { ArrowLeft, Gift, Sparkles, Ticket } from "lucide-react-native";
import { useAuth } from "../../context/AuthContext";
import { BrandLogo } from "../../components/BrandLogo";
import { readPendingReferralCode } from "../../services/growth";

function GoogleLogoSvg() {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24">
      <Path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <Path
        fill="#34A853"
        d="M12 24c3.3 0 6.08-1.09 8.11-2.96l-3.88-3.05c-1.1.74-2.51 1.18-4.23 1.18-3.26 0-6.02-2.2-7-5.16H1.01v3.14C3.05 21.2 7.21 24 12 24Z"
      />
      <Path
        fill="#FBBC05"
        d="M5 14.01c-.25-.74-.39-1.54-.39-2.36 0-.82.14-1.62.39-2.36V6.15H1.01C.37 7.43 0 8.88 0 11.65s.37 4.22 1.01 5.5l3.99-3.14Z"
      />
      <Path
        fill="#EA4335"
        d="M12 4.75c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.07 1.19 15.3 0 12 0 7.21 0 3.05 2.8 1.01 6.85l3.99 3.14c.98-2.96 3.74-5.24 7-5.24Z"
      />
    </Svg>
  );
}

export default function RegisterScreen() {
  const { signUp, signInWithGoogle, openReferralEntryModal } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [pendingCode, setPendingCode] = useState<string | null>(null);

  useEffect(() => {
    readPendingReferralCode().then(setPendingCode).catch(() => {});
  }, []);

  const handleRegister = async () => {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !password) {
      Alert.alert("Missing details", "Please enter your email and password.");
      return;
    }
    if (password.length < 6) {
      Alert.alert("Weak password", "Use at least 6 characters.");
      return;
    }
    if (password !== confirmPassword) {
      Alert.alert("Mismatch", "Passwords do not match.");
      return;
    }

    try {
      setLoading(true);
      await signUp(normalizedEmail, password);
      Alert.alert(
        "Account created",
        "Welcome to Clips to Reel! You can start creating reels right away.",
        [{ text: "Continue", onPress: () => router.replace("/(tabs)") }],
      );
    } catch (err) {
      Alert.alert(
        "Sign up failed",
        err instanceof Error ? err.message : "Could not create account.",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignUp = async () => {
    try {
      setGoogleLoading(true);
      await signInWithGoogle();
      router.replace("/(tabs)");
    } catch (err) {
      Alert.alert(
        "Google Sign-In",
        err instanceof Error ? err.message : "Unable to continue with Google.",
      );
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeRoot} edges={["top", "bottom"]}>
      <View style={styles.topNav}>
        <Pressable
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace("/(tabs)")
          }
          style={styles.backBtn}
        >
          <ArrowLeft size={16} color="#3f3f46" />
        </Pressable>
        <BrandLogo size="sm" onPress={() => router.replace("/(tabs)")} />
        <Pressable
          onPress={() => openReferralEntryModal(pendingCode || "")}
          style={styles.codeBtn}
        >
          <Ticket size={12} color="#047857" />
          <Text style={styles.codeBtnText}>Code?</Text>
        </Pressable>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 12 : 0}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          automaticallyAdjustKeyboardInsets={Platform.OS === "ios"}
          bounces={false}
          contentInsetAdjustmentBehavior="automatic"
          nestedScrollEnabled
        >
          <View style={styles.card}>
            <View style={styles.starterPill}>
              <Sparkles size={13} color="#e11d48" />
              <Text style={styles.starterPillText}>
                2 Clean + 5 Watermarked Exports Free
              </Text>
            </View>

            <Text style={styles.title}>Create free account</Text>
            <Text style={styles.subtitle}>
              Start creating beat-synced reels in seconds. No credit card
              required.
            </Text>

            {pendingCode ? (
              <View style={styles.refBanner}>
                <Gift size={14} color="#059669" />
                <Text style={styles.refBannerText}>
                  Code <Text style={styles.refBold}>{pendingCode}</Text> ready —
                  your friend gets +1 free clean export when you join.
                </Text>
              </View>
            ) : (
              <Pressable
                onPress={() => openReferralEntryModal("")}
                style={styles.haveCodeLink}
              >
                <Ticket size={13} color="#047857" />
                <Text style={styles.haveCodeLinkText}>
                  Have a friend's invite code? Apply it here →
                </Text>
              </Pressable>
            )}

            <Pressable
              style={[
                styles.googleButton,
                (loading || googleLoading) && styles.buttonDisabled,
              ]}
              onPress={handleGoogleSignUp}
              disabled={loading || googleLoading}
            >
              {googleLoading ? (
                <ActivityIndicator size="small" color="#09090b" />
              ) : (
                <>
                  <GoogleLogoSvg />
                  <Text style={styles.googleButtonText}>
                    Sign Up with Google
                  </Text>
                </>
              )}
            </Pressable>

            <View style={styles.dividerRow}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>or create with email</Text>
              <View style={styles.dividerLine} />
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.label}>Email</Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                placeholderTextColor="#a1a1aa"
                autoCapitalize="none"
                keyboardType="email-address"
                editable={!loading && !googleLoading}
                style={styles.input}
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.label}>Password</Text>
              <TextInput
                value={password}
                onChangeText={setPassword}
                placeholder="Minimum 6 characters"
                placeholderTextColor="#a1a1aa"
                secureTextEntry
                editable={!loading && !googleLoading}
                style={styles.input}
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.label}>Confirm Password</Text>
              <TextInput
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                placeholder="Re-enter password"
                placeholderTextColor="#a1a1aa"
                secureTextEntry
                editable={!loading && !googleLoading}
                style={styles.input}
              />
            </View>

            <Pressable
              onPress={handleRegister}
              disabled={loading || googleLoading}
              style={({ pressed }) => [
                styles.submitWrap,
                pressed && { opacity: 0.9 },
                (loading || googleLoading) && styles.buttonDisabled,
              ]}
            >
              <LinearGradient
                colors={["#e11d48", "#db2777"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.submitBtn}
              >
                {loading ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text style={styles.submitBtnText}>Create Free Account</Text>
                )}
              </LinearGradient>
            </Pressable>

            <View style={styles.footerLinkRow}>
              <Text style={styles.footerHint}>Already have an account?</Text>
              <Link href="/(auth)/login" asChild>
                <Pressable>
                  <Text style={styles.footerLink}>Sign In</Text>
                </Pressable>
              </Link>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeRoot: {
    flex: 1,
    backgroundColor: "#fafafa",
  },
  topNav: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: "#ffffff",
    borderBottomWidth: 1,
    borderBottomColor: "#e4e4e7",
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
  codeBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#ecfdf5",
    borderWidth: 1,
    borderColor: "#a7f3d0",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  codeBtnText: {
    fontSize: 11.5,
    fontWeight: "700",
    color: "#047857",
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 18,
    paddingBottom: 36,
  },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 24,
    padding: 22,
    borderWidth: 1,
    borderColor: "#e4e4e7",
    gap: 13,
  },
  starterPill: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#fff1f2",
    borderWidth: 1,
    borderColor: "#fecdd3",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  starterPillText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#be123c",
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
    marginTop: -6,
  },
  refBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#ecfdf5",
    borderWidth: 1,
    borderColor: "#a7f3d0",
    borderRadius: 12,
    padding: 10,
  },
  refBannerText: {
    flex: 1,
    fontSize: 12,
    color: "#065f46",
  },
  refBold: {
    fontWeight: "800",
  },
  haveCodeLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  haveCodeLinkText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#047857",
  },
  googleButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    backgroundColor: "#ffffff",
    borderWidth: 1.5,
    borderColor: "#d4d4d8",
    borderRadius: 14,
    paddingVertical: 13,
  },
  googleButtonText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#09090b",
  },
  dividerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: "#e4e4e7",
  },
  dividerText: {
    fontSize: 11.5,
    fontWeight: "600",
    color: "#71717a",
  },
  formGroup: {
    gap: 5,
  },
  label: {
    fontSize: 12,
    fontWeight: "700",
    color: "#3f3f46",
  },
  input: {
    backgroundColor: "#fafafa",
    borderWidth: 1,
    borderColor: "#d4d4d8",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10.5,
    fontSize: 14,
    color: "#09090b",
  },
  submitWrap: {
    borderRadius: 14,
    overflow: "hidden",
    marginTop: 4,
  },
  submitBtn: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
  },
  submitBtnText: {
    fontSize: 14.5,
    fontWeight: "800",
    color: "#ffffff",
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  footerLinkRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginTop: 4,
  },
  footerHint: {
    fontSize: 12.5,
    color: "#71717a",
  },
  footerLink: {
    fontSize: 12.5,
    fontWeight: "800",
    color: "#09090b",
  },
});
