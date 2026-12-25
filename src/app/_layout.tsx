import { useCallback, useEffect, useState } from "react";
import { useEventListener } from "expo";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StyleSheet, View } from "react-native";
import { useVideoPlayer, VideoView } from "expo-video";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ensureSkiaFontsLoaded } from "../engine/skiaFonts";
import { AuthProvider, useAuth } from "../context/AuthContext";
import {
  registerForPushNotificationsAsync,
  subscribeNotificationNavigation,
} from "../services/notifications";
import { InviteFriendsModal } from "../components/InviteFriendsModal";
import {
  ReferralCelebrationModal,
  ReferralEntryModal,
} from "../components/ReferralFlowModal";
import { AppErrorBoundary } from "../components/AppErrorBoundary";
import { GlobalStatusModal } from "../components/GlobalStatusModal";

// Keep the blank native splash up until the video has a frame to show
void SplashScreen.preventAutoHideAsync();
const hideNativeSplash = () => void SplashScreen.hideAsync();

function StartupVideoSplash() {
  const [visible, setVisible] = useState(true);
  const player = useVideoPlayer(
    require("../../assets/CTRM-9-20-Splash-screen.mp4"),
    (instance) => {
      instance.loop = false;
      instance.muted = true;
      instance.play();
    },
  );
  const dismiss = useCallback(() => {
    hideNativeSplash();
    setVisible(false);
    player.pause();
  }, [player]);

  useEventListener(player, "playToEnd", dismiss);
  useEventListener(player, "statusChange", ({ status, error }) => {
    if (status === "readyToPlay") player.play();
    if (status === "error") {
      console.warn("[splash] video failed", error?.message);
      dismiss();
    }
  });

  useEffect(() => {
    const fallback = setTimeout(dismiss, 15000);
    // Never stay on the native splash if the first frame is not reported
    const reveal = setTimeout(hideNativeSplash, 3000);
    player.play();
    return () => {
      clearTimeout(fallback);
      clearTimeout(reveal);
      player.pause();
    };
  }, [dismiss, player]);

  if (!visible) return null;

  return (
    <View style={styles.splashOverlay}>
      <VideoView
        player={player}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        nativeControls={false}
        surfaceType="textureView"
        onFirstFrameRender={hideNativeSplash}
      />
    </View>
  );
}

function GlobalAuthModals() {
  const {
    user,
    inviteModalOpen,
    closeInviteModal,
    referralModalOpen,
    referralInitialCode,
    closeReferralEntryModal,
    referralCelebration,
    closeReferralCelebration,
  } = useAuth();

  useEffect(() => {
    const sub = subscribeNotificationNavigation();
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!user?.id) return;
    void registerForPushNotificationsAsync();
  }, [user?.id]);

  return (
    <>
      <InviteFriendsModal
        isOpen={inviteModalOpen}
        onClose={closeInviteModal}
      />
      <ReferralEntryModal
        isOpen={referralModalOpen}
        initialCode={referralInitialCode}
        onClose={closeReferralEntryModal}
      />
      <ReferralCelebrationModal
        isOpen={referralCelebration.isOpen}
        onClose={closeReferralCelebration}
        referrerFirstName={referralCelebration.referrerFirstName}
        rewarded={referralCelebration.rewarded}
      />
    </>
  );
}

export default function RootLayout() {
  useEffect(() => {
    void ensureSkiaFontsLoaded();
  }, []);

  return (
    <SafeAreaProvider>
      <AuthProvider>
        <StatusBar style="dark" />

        <AppErrorBoundary>
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="editor/[templateId]" />
            <Stack.Screen name="studio" />
            <Stack.Screen name="auth/callback" />
            <Stack.Screen name="+not-found" />
            <Stack.Screen name="pricing" />
            <Stack.Screen name="notifications" />
            <Stack.Screen name="privacy" />
            <Stack.Screen name="terms" />
            <Stack.Screen name="refund-policy" />
            <Stack.Screen
              name="(auth)"
              options={{ presentation: "card" }}
            />
          </Stack>
        </AppErrorBoundary>

        <GlobalAuthModals />
        <GlobalStatusModal />
        <StartupVideoSplash />
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  splashOverlay: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#000000",
    elevation: 9999,
    zIndex: 9999,
  },
});
