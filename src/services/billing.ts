import { ApiError, apiRequest } from "./api";

export interface ProPackInfo {
  id: string;
  name: string;
  baseAmountPaise?: number;
  baseAmountInr?: number;
  originalAmountPaise?: number;
  originalAmountInr?: number;
  gstPercent?: number;
  gstAmountPaise?: number;
  gstAmountInr?: number;
  discountPercent?: number;
  amountPaise?: number;
  amountInr: number;
  currency?: string;
  cleanCreditsAdded: number;
  watermarkedCreditsReset: number;
  creditsAdded: number;
  draftSlots: number;
  unlocksProTemplates?: boolean;
}

export interface PaymentRecord {
  id: string;
  plan_id?: string;
  razorpay_order_id?: string;
  razorpay_payment_id?: string;
  amount_paise: number;
  currency: string;
  credits_added?: number;
  clean_credits_added?: number;
  watermarked_credits_reset?: number;
  status: string;
  created_at: string;
  paid_at: string | null;
}

export type BillingPlanResponse = {
  razorpayConfigured: boolean;
  proPackEnabled?: boolean;
  checkoutEnabled?: boolean;
  basic?: {
    cleanCredits: number;
    watermarkedCredits: number;
    draftSlots: number;
  };
  pack: ProPackInfo;
  packs?: ProPackInfo[];
  payments: PaymentRecord[];
};

export interface UserProfile {
  id?: string;
  email?: string | null;
  full_name?: string | null;
  avatar_url?: string | null;
  role: string;
  plan_tier: string;
  clean_credits: number;
  watermarked_credits: number;
  export_credits: number;
  draft_slots: number;
  referral_code?: string | null;
  referred_by?: string | null;
}

export type ProfileResponse = {
  profile: UserProfile;
};

export type ExportGateCode = "PRO_TEMPLATE_REQUIRED" | "NO_CREDITS";

export interface ExportCheckResult {
  allowed: boolean;
  code?: ExportGateCode;
  error?: string;
  showWatermark?: boolean;
  planTier?: string;
  cleanCredits?: number;
  watermarkedCredits?: number;
  remainingCredits?: number;
  isAdmin?: boolean;
}

export interface CreateOrderResponse {
  orderId: string;
  planId: string;
  amount: number;
  currency: string;
  keyId: string;
  cleanCreditsAdded: number;
  watermarkedCreditsReset: number;
  creditsAdded: number;
}

export interface VerifyPaymentResponse {
  ok: boolean;
  alreadyProcessed: boolean;
  planTier: string;
  cleanCredits: number;
  watermarkedCredits: number;
  exportCredits: number;
  draftSlots: number;
}

export function formatInrFromPaise(
  paise: number,
  forceDecimals = false,
): string {
  const safePaise = Number.isFinite(paise) ? paise : 0;
  const rupees = safePaise / 100;
  const showDecimals = forceDecimals || safePaise % 100 !== 0;
  return rupees.toLocaleString("en-IN", {
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  });
}

export function getPackPricingBreakdown(pack: ProPackInfo) {
  const fallbackPaise = Math.round((pack.amountInr || 0) * 100);
  const basePaise =
    pack.baseAmountPaise ??
    (pack.baseAmountInr !== undefined
      ? Math.round(pack.baseAmountInr * 100)
      : pack.amountPaise ?? fallbackPaise);
  const originalPaise =
    pack.originalAmountPaise ??
    (pack.originalAmountInr !== undefined
      ? Math.round(pack.originalAmountInr * 100)
      : 0);
  const gstPercent = pack.gstPercent ?? 0;
  const gstPaise =
    pack.gstAmountPaise ??
    (pack.gstAmountInr !== undefined
      ? Math.round(pack.gstAmountInr * 100)
      : Math.round((basePaise * gstPercent) / 100));
  const totalPaise =
    pack.baseAmountPaise !== undefined || pack.baseAmountInr !== undefined
      ? basePaise + gstPaise
      : pack.amountPaise ?? fallbackPaise;
  const discountPercent =
    pack.discountPercent ??
    (originalPaise > basePaise
      ? Math.round(((originalPaise - basePaise) / originalPaise) * 100)
      : 0);

  return {
    basePaise,
    originalPaise,
    gstPercent,
    gstPaise,
    totalPaise,
    discountPercent,
    hasStrikeOff: originalPaise > basePaise && discountPercent > 0,
    hasGst: gstPercent > 0 && gstPaise > 0,
  };
}

export function getBillingPlan() {
  return apiRequest<BillingPlanResponse>("/api/billing/plan");
}

export function getProfile() {
  return apiRequest<ProfileResponse>("/api/me");
}

export function createProOrder(planId: string = "pro") {
  return apiRequest<CreateOrderResponse>("/api/billing/create-order", {
    method: "POST",
    body: JSON.stringify({ planId }),
  });
}

export function verifyProPayment(params: {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}) {
  return apiRequest<VerifyPaymentResponse>("/api/billing/verify-payment", {
    method: "POST",
    body: JSON.stringify(params),
  });
}

export async function checkExportAccessGate(
  templateId: string,
): Promise<ExportCheckResult> {
  try {
    return await apiRequest<ExportCheckResult>("/api/exports/check", {
      method: "POST",
      body: JSON.stringify({ templateId }),
    });
  } catch (err) {
    if (err instanceof ApiError && err.status === 403) {
      return {
        allowed: false,
        code: (err.code as ExportGateCode) || "NO_CREDITS",
        error: err.message,
        planTier: String(err.data?.planTier || "basic"),
        cleanCredits: Number(err.data?.cleanCredits ?? 0),
        watermarkedCredits: Number(err.data?.watermarkedCredits ?? 0),
        remainingCredits: Number(err.data?.remainingCredits ?? 0),
      };
    }
    throw err;
  }
}
