import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import type { Session, User } from "@supabase/supabase-js";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { supabase } from "../services/supabase";
import { getProfile, type UserProfile } from "../services/billing";
import {
  claimReferralCode,
  clearPendingReferralCode,
  normalizeReferralCode,
  readPendingReferralCode,
  type ClaimReferralResponse,
} from "../services/growth";

WebBrowser.maybeCompleteAuthSession();

type ReferralCelebrationState = {
  isOpen: boolean;
  referrerFirstName: string;
  rewarded: boolean;
};

type AuthContextType = {
  session: Session | null;
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  refreshProfile: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  inviteModalOpen: boolean;
  openInviteModal: () => void;
  closeInviteModal: () => void;
  referralModalOpen: boolean;
  referralInitialCode: string;
  openReferralEntryModal: (initialCode?: string) => void;
  closeReferralEntryModal: () => void;
  referralCelebration: ReferralCelebrationState;
  closeReferralCelebration: () => void;
  claimAndCelebrateReferral: (code: string) => Promise<ClaimReferralResponse>;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [referralModalOpen, setReferralModalOpen] = useState(false);
  const [referralInitialCode, setReferralInitialCode] = useState("");
  const [referralCelebration, setReferralCelebration] =
    useState<ReferralCelebrationState>({
      isOpen: false,
      referrerFirstName: "Your friend",
      rewarded: false,
    });

  const claimedUserRef = useRef<string | null>(null);
  const restoredUserRef = useRef<string | null>(null);

  const refreshProfile = useCallback(async () => {
    try {
      const {
        data: { session: activeSession },
      } = await supabase.auth.getSession();
      if (!activeSession) {
        setProfile(null);
        return;
      }
      const res = await getProfile();
      setProfile(res.profile);
    } catch {
      // Ignore transient network errors when refreshing profile
    }
  }, []);

  const restoreUserProfile = useCallback(async (
    activeSession: Session,
  ): Promise<UserProfile | null> => {
    const userId = activeSession.user.id;
    if (restoredUserRef.current === userId) return null;

    restoredUserRef.current = userId;
    try {
      const res = await getProfile();
      return res.profile;
    } catch {
      restoredUserRef.current = null;
      return null;
    }
  }, []);

  const claimAndCelebrateReferral = useCallback(
    async (code: string): Promise<ClaimReferralResponse> => {
      const cleaned = normalizeReferralCode(code);
      if (cleaned.length < 4) {
        return { claimed: false, rewarded: false, reason: "invalid_code" };
      }

      try {
        const res = await claimReferralCode(cleaned);
        await clearPendingReferralCode();
        if (res.claimed) {
          setReferralCelebration({
            isOpen: true,
            referrerFirstName: res.referrerFirstName || "Your friend",
            rewarded: Boolean(res.rewarded),
          });
          await refreshProfile();
        }
        return res;
      } catch {
        return { claimed: false, rewarded: false, reason: "error" };
      }
    },
    [refreshProfile],
  );

  useEffect(() => {
    let mounted = true;

    const handleSession = async (nextSession: Session | null) => {
      if (!mounted) return;
      setSession(nextSession);
      setLoading(false);

      if (!nextSession) {
        setProfile(null);
        claimedUserRef.current = null;
        restoredUserRef.current = null;
        return;
      }

      const restoredProfile = await restoreUserProfile(nextSession);
      if (mounted && restoredProfile) setProfile(restoredProfile);

      if (claimedUserRef.current !== nextSession.user.id) {
        claimedUserRef.current = nextSession.user.id;
        const pendingCode = await readPendingReferralCode();
        if (pendingCode && mounted) {
          await claimAndCelebrateReferral(pendingCode);
        }
      }
    };

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      void handleSession(nextSession);
    });

    supabase.auth.getSession().then(({ data, error }) => {
      if (error) console.error("Session error:", error.message);
      void handleSession(data.session);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [claimAndCelebrateReferral, restoreUserProfile]);

  // Handle incoming referral deep links (e.g. clipstoreel://?ref=CODE)
  useEffect(() => {
    const checkUrl = (url: string | null) => {
      if (!url) return;
      try {
        const parsed = Linking.parse(url);
        const refParam = parsed.queryParams?.ref;
        if (typeof refParam === "string") {
          const cleaned = normalizeReferralCode(refParam);
          if (cleaned.length >= 4) {
            setReferralInitialCode(cleaned);
            setReferralModalOpen(true);
          }
        }
      } catch {
        // Ignore malformed URLs
      }
    };

    Linking.getInitialURL().then(checkUrl).catch(() => {});
    const sub = Linking.addEventListener("url", ({ url }) => checkUrl(url));
    return () => sub.remove();
  }, []);

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) throw error;
  };

  const signUp = async (email: string, password: string) => {
    const { error } = await supabase.auth.signUp({
      email,
      password,
    });
    if (error) throw error;
  };

  const googleAuthInFlightRef = useRef(false);

  const signInWithGoogle = async () => {
    if (googleAuthInFlightRef.current) return;
    googleAuthInFlightRef.current = true;
    try {
      const redirectTo = Linking.createURL("auth/callback", {
        scheme: "clipstoreel",
      });

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo,
          skipBrowserRedirect: true,
        },
      });

      if (error) throw error;
      if (!data.url) throw new Error("Google authentication URL missing.");

      const result = await WebBrowser.openAuthSessionAsync(
        data.url,
        redirectTo,
      );

      if (result.type !== "success") return;

      const { queryParams } = Linking.parse(result.url);

      const oauthError =
        queryParams?.error_description ?? queryParams?.error;

      if (oauthError) {
        throw new Error(String(oauthError));
      }

      const code = queryParams?.code;

      if (!code || typeof code !== "string") {
        throw new Error("Authorization code not received.");
      }

      const { error: exchangeError } =
        await supabase.auth.exchangeCodeForSession(code);

      if (exchangeError) throw exchangeError;
    } finally {
      googleAuthInFlightRef.current = false;
    }
  };

  const signOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    setProfile(null);
  };

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        profile,
        loading,
        refreshProfile,
        signIn,
        signUp,
        signInWithGoogle,
        signOut,
        inviteModalOpen,
        openInviteModal: () => setInviteModalOpen(true),
        closeInviteModal: () => setInviteModalOpen(false),
        referralModalOpen,
        referralInitialCode,
        openReferralEntryModal: (initialCode = "") => {
          setReferralInitialCode(initialCode);
          setReferralModalOpen(true);
        },
        closeReferralEntryModal: () => setReferralModalOpen(false),
        referralCelebration,
        closeReferralCelebration: () =>
          setReferralCelebration((prev) => ({ ...prev, isOpen: false })),
        claimAndCelebrateReferral,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be inside AuthProvider");
  }

  return context;
}
