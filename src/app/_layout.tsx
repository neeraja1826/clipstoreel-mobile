import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider, useAuth } from "../context/AuthContext";
import { InviteFriendsModal } from "../components/InviteFriendsModal";
import {
  ReferralCelebrationModal,
  ReferralEntryModal,
} from "../components/ReferralFlowModal";
import { AppErrorBoundary } from "../components/AppErrorBoundary";
import { GlobalStatusModal } from "../components/GlobalStatusModal";

function GlobalAuthModals() {
  const {
    inviteModalOpen,
    closeInviteModal,
    referralModalOpen,
    referralInitialCode,
    closeReferralEntryModal,
    referralCelebration,
    closeReferralCelebration,
  } = useAuth();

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
        creditsAdded={referralCelebration.rewarded ? 3 : 0}
      />
    </>
  );
}

export default function RootLayout() {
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
      </AuthProvider>
    </SafeAreaProvider>
  );
}
