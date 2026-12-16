import AsyncStorage from "@react-native-async-storage/async-storage";
import { apiRequest } from "./api";

export type FeedbackReasonCode =
  | "price_high"
  | "need_more_templates"
  | "only_need_few"
  | "payment_issue"
  | "just_exploring"
  | "other";

export type FeedbackTriggerSource =
  | "pricing_exit"
  | "upgrade_modal_close"
  | "razorpay_dismiss";

export interface FeedbackStatusResponse {
  enabled: boolean;
  referralEnabled: boolean;
  alreadySubmitted: boolean;
}

export interface ValidateReferralResponse {
  valid: boolean;
  enabled: boolean;
  code?: string;
  referrerFirstName?: string;
}

export interface ClaimReferralResponse {
  claimed: boolean;
  rewarded?: boolean;
  reason?: string;
  referrerFirstName?: string;
}

export interface ReferralMeResponse {
  enabled: boolean;
  referralCode: string;
  creditsEarned: number;
  maxCredits: number;
  remainingCap: number;
  totalInvited: number;
  rewardedCount: number;
  pendingCount: number;
  canClaimReferral?: boolean;
}

export interface WatermarkStatusResponse {
  showWatermark: boolean;
  reason: string;
  planTier: string;
  cleanCredits: number;
  watermarkedCredits: number;
}

const FEEDBACK_SUPPRESS_KEY = "ctr_upgrade_feedback_until_v1";
const REF_STORAGE_KEY = "ctr_pending_ref_code_v1";

export function normalizeReferralCode(code: string): string {
  return code
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}

export async function isFeedbackSuppressedLocally(): Promise<boolean> {
  try {
    const raw = await AsyncStorage.getItem(FEEDBACK_SUPPRESS_KEY);
    if (!raw) return false;
    return Date.now() < Number(raw);
  } catch {
    return false;
  }
}

export async function suppressFeedbackLocally(days: number): Promise<void> {
  try {
    const until = Date.now() + days * 24 * 60 * 60 * 1000;
    await AsyncStorage.setItem(FEEDBACK_SUPPRESS_KEY, String(until));
  } catch {
    // Ignore storage errors
  }
}

export async function savePendingReferralCode(code: string): Promise<void> {
  const cleaned = normalizeReferralCode(code);
  if (cleaned.length < 4 || cleaned.length > 20) return;
  try {
    await AsyncStorage.setItem(REF_STORAGE_KEY, cleaned);
  } catch {
    // Ignore storage errors
  }
}

export async function readPendingReferralCode(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(REF_STORAGE_KEY);
  } catch {
    return null;
  }
}

export async function clearPendingReferralCode(): Promise<void> {
  try {
    await AsyncStorage.removeItem(REF_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function fetchFeedbackStatus() {
  return apiRequest<FeedbackStatusResponse>("/api/feedback/status");
}

export function submitDropoffFeedback(params: {
  reasonCode: FeedbackReasonCode;
  comment?: string;
  triggerSource: FeedbackTriggerSource;
}) {
  return apiRequest<{ ok: boolean; ignored?: boolean; alreadySubmitted?: boolean }>(
    "/api/feedback/dropoff",
    {
      method: "POST",
      body: JSON.stringify(params),
    },
  );
}

export async function validateReferralCode(
  code: string,
): Promise<ValidateReferralResponse> {
  const cleaned = normalizeReferralCode(code);
  if (cleaned.length < 4) {
    return { valid: false, enabled: true };
  }
  return apiRequest<ValidateReferralResponse>(
    `/api/referrals/validate?code=${encodeURIComponent(cleaned)}`,
  );
}

export function fetchMyReferralInfo() {
  return apiRequest<ReferralMeResponse>("/api/referrals/me");
}

export function claimReferralCode(code: string) {
  return apiRequest<ClaimReferralResponse>("/api/referrals/claim", {
    method: "POST",
    body: JSON.stringify({ code: normalizeReferralCode(code) }),
  });
}

export function fetchWatermarkStatus() {
  return apiRequest<WatermarkStatusResponse>("/api/watermark");
}

export function trackUsageEvent(params: {
  templateId: string;
  eventType: "open" | "upload" | "export";
  resolution?: string;
  hadWatermark?: boolean;
}) {
  return apiRequest<{ ok: boolean }>("/api/analytics/event", {
    method: "POST",
    body: JSON.stringify(params),
  }).catch(() => ({ ok: false }));
}
