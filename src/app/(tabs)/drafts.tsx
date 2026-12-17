import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router, useFocusEffect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Clock,
  Crown,
  FolderOpen,
  ImageIcon,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react-native";
import { useAuth } from "../../context/AuthContext";
import {
  deleteDraft,
  listDrafts,
  type DraftListResponse,
} from "../../services/drafts";
import { getTemplates } from "../../services/templates";
import {
  formatInrFromPaise,
  getBillingPlan,
  getPackPricingBreakdown,
  type BillingPlanResponse,
} from "../../services/billing";
import { useFocusedAutoRefresh } from "../../hooks/useFocusedAutoRefresh";
import { BrandLogo } from "../../components/BrandLogo";
import { UserAccountMenu } from "../../components/UserAccountMenu";
import { UpgradeProModal } from "../../components/UpgradeProModal";
import {
  ScrollReveal,
  ScrollRevealProvider,
  useScrollRevealController,
} from "../../components/ScrollReveal";

function formatUpdatedAt(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function DraftsLoadingSkeleton() {
  return (
    <View style={styles.skelWrap}>
      <View style={styles.skelHeader}>
        <View style={styles.skelPill} />
        <View style={styles.skelTitle} />
        <View style={styles.skelSub} />
        <View style={styles.skelSlotBox} />
      </View>

      {[0, 1].map((idx) => (
        <View key={idx} style={styles.skelCard}>
          <View style={styles.skelThumb} />
          <View style={styles.skelBody}>
            <View style={styles.skelLineLg} />
            <View style={styles.skelLineMd} />
            <View style={styles.skelBtnsRow}>
              <View style={styles.skelBtnPrimary} />
              <View style={styles.skelBtnDel} />
            </View>
          </View>
        </View>
      ))}
    </View>
  );
}

export default function DraftsScreen() {
  const {
    user,
    loading: authLoading,
    signInWithGoogle,
    refreshProfile,
  } = useAuth();
  const [data, setData] = useState<DraftListResponse | null>(null);
  const [templateTitleMap, setTemplateTitleMap] = useState<
    Record<string, { title: string; thumbnail: string }>
  >({});
  const [fetching, setFetching] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [billingPlan, setBillingPlan] =
    useState<BillingPlanResponse | null>(null);

  const { contextValue: revealContextValue, scrollProps: revealScrollProps } =
    useScrollRevealController();

  const loadTemplateTitles = useCallback(async () => {
    const res = await getTemplates();
    if (!res?.templates) return;
    const map: Record<string, { title: string; thumbnail: string }> = {};
    for (const tpl of res.templates) {
      map[tpl.id] = { title: tpl.title, thumbnail: tpl.thumbnail };
    }
    setTemplateTitleMap(map);
  }, []);

  useFocusedAutoRefresh(loadTemplateTitles);

  const loadBillingPlan = useCallback(async () => {
    try {
      setBillingPlan(await getBillingPlan());
    } catch {
      setBillingPlan(null);
    }
  }, []);

  useFocusedAutoRefresh(loadBillingPlan);

  const loadDrafts = useCallback(async () => {
    if (!user) {
      setData(null);
      setFetching(false);
      setRefreshing(false);
      return;
    }

    setFetching(true);
    setErrorMsg(null);
    try {
      const response = await listDrafts();
      setData(response);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to load saved drafts.",
      );
    } finally {
      setFetching(false);
      setRefreshing(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      void loadDrafts();
    }, [loadDrafts]),
  );

  const handleGoogleSignIn = async () => {
    if (signingIn) return;
    setSigningIn(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      Alert.alert(
        "Sign In Failed",
        err instanceof Error
          ? err.message
          : "Could not complete Google sign-in.",
      );
    } finally {
      setSigningIn(false);
    }
  };

  const pack = billingPlan?.pack;
  const breakdown = pack ? getPackPricingBreakdown(pack) : null;
  const isCheckoutEnabled =
    billingPlan?.proPackEnabled !== false &&
    billingPlan?.checkoutEnabled !== false &&
    Boolean(pack && breakdown);

  const handleDelete = (draftId: string, draftTitle: string) => {
    if (deletingId) return;
    Alert.alert(
      "Delete Draft?",
      `Delete "${draftTitle}"? All saved media in this draft slot will be permanently removed.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            setDeletingId(draftId);
            setErrorMsg(null);
            try {
              await deleteDraft(draftId);
              setData((prev) =>
                prev
                  ? {
                      ...prev,
                      usedSlots: Math.max(0, prev.usedSlots - 1),
                      drafts: prev.drafts.filter((d) => d.id !== draftId),
                    }
                  : prev,
              );
            } catch (err) {
              setErrorMsg(
                err instanceof Error ? err.message : "Failed to delete draft.",
              );
            } finally {
              setDeletingId(null);
            }
          },
        },
      ],
    );
  };

  const emptySlotsCount = data?.canUseDrafts
    ? Math.max(0, data.maxSlots - data.drafts.length)
    : 0;

  return (
    <SafeAreaView style={styles.safeRoot} edges={["top"]}>
      {/* Header matching website drafts/page.tsx */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Pressable
            onPress={() =>
              router.canGoBack() ? router.back() : router.replace("/(tabs)")
            }
            style={styles.backBtn}
            accessibilityLabel="Go back"
          >
            <ArrowLeft size={16} color="#64748b" />
          </Pressable>
          <BrandLogo
            size="sm"
            onPress={() => router.replace("/(tabs)")}
          />
        </View>

        <View style={styles.headerRight}>
          <UserAccountMenu compact />
        </View>
      </View>

      <ScrollRevealProvider value={revealContextValue}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          {...revealScrollProps}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                void loadDrafts();
              }}
              tintColor="#4f46e5"
            />
          }
        >
          {authLoading || (user && fetching && !data) ? (
            <DraftsLoadingSkeleton />
          ) : !user ? (
            /* Signed-out Gate matching web drafts/page.tsx */
            <ScrollReveal distance={14} initialScale={0.94}>
              <View style={styles.signedOutCard}>
                <View style={styles.signedOutIconBox}>
                  <FolderOpen size={28} color="#4f46e5" />
                </View>

                <View style={styles.signedOutCopy}>
                  <Text style={styles.signedOutTitle}>
                    Sign In to View Your Drafts
                  </Text>
                  <Text style={styles.signedOutText}>
                    Your saved Pro cloud drafts are stored privately under your
                    account so you can resume editing from any device.
                  </Text>
                </View>

                <Pressable
                  onPress={() => void handleGoogleSignIn()}
                  disabled={signingIn}
                  style={({ pressed }) => [
                    styles.googleContinueBtn,
                    pressed && styles.pressed,
                    signingIn && { opacity: 0.7 },
                  ]}
                >
                  {signingIn ? (
                    <ActivityIndicator size="small" color="#ffffff" />
                  ) : (
                    <Text style={styles.googleContinueText}>
                      Continue with Google
                    </Text>
                  )}
                </Pressable>
              </View>
            </ScrollReveal>
          ) : data && !data.canUseDrafts ? (
            /* Dark Pro Gate matching web drafts/page.tsx */
            <ScrollReveal distance={14} initialScale={0.94}>
              <View style={styles.proGateCard}>
                <LinearGradient
                  colors={["rgba(245, 158, 11, 0.24)", "rgba(15, 23, 42, 0)"]}
                  start={{ x: 1, y: 0 }}
                  end={{ x: 0.2, y: 0.8 }}
                  style={StyleSheet.absoluteFill}
                />

                <View style={styles.proGateBadge}>
                  <Crown size={13} color="#fcd34d" fill="#fcd34d" />
                  <Text style={styles.proGateBadgeText}>PRO FEATURE</Text>
                </View>

                <Text style={styles.proGateTitle}>
                  Save Up to {pack?.draftSlots ?? "—"} Cloud Drafts
                </Text>

                {pack && breakdown ? (
                  <Text style={styles.proGateSub}>
                    Upgrade to the one-time{" "}
                    <Text style={styles.proGateBold}>
                      ₹{formatInrFromPaise(breakdown.totalPaise)} {pack.name}
                    </Text>{" "}
                    to unlock {pack.draftSlots} private cloud draft slots—plus{" "}
                    {pack.cleanCreditsAdded} watermark-free exports,{" "}
                    {pack.watermarkedCreditsReset} bonus watermarked exports,
                    and all Pro templates.
                  </Text>
                ) : (
                  <Text style={styles.proGateSub}>
                    Loading the latest Pro Pack details…
                  </Text>
                )}

                <View style={styles.proGateActions}>
                  <Pressable
                    onPress={() => {
                      if (isCheckoutEnabled) setShowUpgradeModal(true);
                    }}
                    disabled={!isCheckoutEnabled}
                    style={({ pressed }) => [
                      styles.proUpgradeBtnWrap,
                      pressed && styles.pressed,
                    ]}
                  >
                    <LinearGradient
                      colors={["#fbbf24", "#f97316", "#f43f5e"]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                      style={styles.proUpgradeBtn}
                    >
                      <Crown size={15} color="#ffffff" />
                      <Text style={styles.proUpgradeBtnText}>
                        {isCheckoutEnabled && pack && breakdown
                          ? `Upgrade to Pro — ₹${formatInrFromPaise(breakdown.totalPaise)}`
                          : billingPlan?.proPackEnabled === false
                            ? "Pro Pack Paused"
                            : billingPlan?.checkoutEnabled === false
                              ? "Online Payments Paused"
                              : "Loading Pro Pack…"}
                      </Text>
                    </LinearGradient>
                  </Pressable>

                  <Pressable
                    onPress={() => router.push("/(tabs)/templates")}
                    style={({ pressed }) => [
                      styles.proBrowseBtn,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text style={styles.proBrowseBtnText}>
                      Browse Templates
                    </Text>
                  </Pressable>
                </View>
              </View>
            </ScrollReveal>
          ) : (
            /* Signed-in Pro Drafts View matching web drafts/page.tsx */
            <View style={styles.proSectionWrap}>
              <View style={styles.proHeaderBlock}>
                <View style={styles.proCloudBadge}>
                  <Sparkles size={13} color="#4f46e5" />
                  <Text style={styles.proCloudBadgeText}>Pro Cloud Drafts</Text>
                </View>

                <Text style={styles.pageTitle}>My Saved Drafts</Text>
                <Text style={styles.pageSubtitle}>
                  Resume any saved reel template with all uploaded media, outro
                  branding, and custom text intact.
                </Text>

                {data && (
                  <View style={styles.slotCounterPill}>
                    <FolderOpen size={15} color="#4f46e5" />
                    <Text style={styles.slotCounterLabel}>Draft Slots:</Text>
                    <Text
                      style={[
                        styles.slotCounterValue,
                        data.usedSlots >= data.maxSlots &&
                          styles.slotCounterFull,
                      ]}
                    >
                      {data.usedSlots} / {data.maxSlots} Used
                    </Text>
                  </View>
                )}
              </View>

              {errorMsg && (
                <View style={styles.errorBanner}>
                  <View style={styles.errorLeft}>
                    <AlertCircle size={15} color="#b91c1c" />
                    <Text style={styles.errorText}>{errorMsg}</Text>
                  </View>
                  <Pressable onPress={() => setErrorMsg(null)}>
                    <Text style={styles.errorDismiss}>Dismiss</Text>
                  </Pressable>
                </View>
              )}

              <View style={styles.cardsList}>
                {(data?.drafts || []).map((draft, idx) => {
                  const tplInfo = templateTitleMap[draft.template_id];
                  const previewImg = draft.thumbnail_url || tplInfo?.thumbnail;
                  const tplBadgeLabel = tplInfo?.title || draft.template_id;
                  const isDeleting = deletingId === draft.id;

                  return (
                    <ScrollReveal
                      key={draft.id}
                      delay={idx * 60}
                      distance={18}
                      initialScale={0.92}
                    >
                      <View style={styles.draftCard}>
                        <View style={styles.draftThumbWrap}>
                          {previewImg ? (
                            <Image
                              source={{ uri: previewImg }}
                              style={styles.draftThumbImg}
                              resizeMode="cover"
                            />
                          ) : (
                            <ImageIcon size={28} color="#94a3b8" />
                          )}
                          <View style={styles.templateOverlayBadge}>
                            <Text
                              style={styles.templateOverlayText}
                              numberOfLines={1}
                            >
                              {tplBadgeLabel}
                            </Text>
                          </View>
                        </View>

                        <View style={styles.draftBody}>
                          <View style={styles.draftTextGroup}>
                            <Text style={styles.draftTitle} numberOfLines={1}>
                              {draft.title || "Untitled Reel"}
                            </Text>

                            <View style={styles.draftMetaRow}>
                              <View style={styles.draftMetaItem}>
                                <ImageIcon size={13} color="#6366f1" />
                                <Text style={styles.draftMetaText}>
                                  {draft.media_count}{" "}
                                  {draft.media_count === 1
                                    ? "saved file"
                                    : "saved files"}
                                </Text>
                              </View>
                              <Text style={styles.draftMetaDot}>•</Text>
                              <View style={styles.draftMetaItem}>
                                <Clock size={12.5} color="#94a3b8" />
                                <Text style={styles.draftMetaText}>
                                  {formatUpdatedAt(draft.updated_at)}
                                </Text>
                              </View>
                            </View>
                          </View>

                          <View style={styles.draftActionsRow}>
                            <Pressable
                              onPress={() =>
                                router.push({
                                  pathname: "/editor/[templateId]",
                                  params: {
                                    templateId: draft.template_id,
                                    draftId: draft.id,
                                  },
                                })
                              }
                              style={({ pressed }) => [
                                styles.resumeBtnWrap,
                                pressed && styles.pressed,
                              ]}
                            >
                              <LinearGradient
                                colors={["#9333ea", "#4f46e5", "#7c3aed"]}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 0 }}
                                style={styles.resumeBtnGrad}
                              >
                                <Text style={styles.resumeBtnText}>
                                  Resume Editing
                                </Text>
                                <ArrowRight size={14} color="#ffffff" />
                              </LinearGradient>
                            </Pressable>

                            <Pressable
                              onPress={() =>
                                handleDelete(draft.id, draft.title)
                              }
                              disabled={Boolean(deletingId)}
                              style={({ pressed }) => [
                                styles.deleteBtn,
                                pressed && { backgroundColor: "#fee2e2" },
                                Boolean(deletingId) && { opacity: 0.5 },
                              ]}
                              accessibilityLabel="Delete draft"
                            >
                              {isDeleting ? (
                                <ActivityIndicator
                                  size="small"
                                  color="#dc2626"
                                />
                              ) : (
                                <Trash2 size={16} color="#dc2626" />
                              )}
                            </Pressable>
                          </View>
                        </View>
                      </View>
                    </ScrollReveal>
                  );
                })}

                {/* Empty Dashed Slot Placeholders matching web drafts/page.tsx */}
                {Array.from({ length: emptySlotsCount }).map((_, idx) => (
                  <ScrollReveal
                    key={`empty-slot-${idx}`}
                    delay={((data?.drafts.length || 0) + idx) * 60}
                    distance={18}
                    initialScale={0.92}
                  >
                    <Pressable
                      onPress={() => router.push("/(tabs)/templates")}
                      style={({ pressed }) => [
                        styles.emptySlotCard,
                        pressed && { opacity: 0.88 },
                      ]}
                    >
                      <View style={styles.emptySlotIcon}>
                        <Plus size={20} color="#94a3b8" />
                      </View>
                      <View style={styles.emptySlotCopy}>
                        <Text style={styles.emptySlotTitle}>
                          Available Draft Slot
                        </Text>
                        <Text style={styles.emptySlotSub}>
                          Open any template, upload your photos or clips, and
                          click{" "}
                          <Text style={styles.emptySlotBold}>Save Draft</Text>{" "}
                          to store it here.
                        </Text>
                      </View>
                    </Pressable>
                  </ScrollReveal>
                ))}
              </View>
            </View>
          )}
        </ScrollView>
      </ScrollRevealProvider>

      <UpgradeProModal
        isOpen={showUpgradeModal}
        onClose={() => setShowUpgradeModal(false)}
        reason="PRO_TEMPLATE_REQUIRED"
        onSuccess={() => {
          void refreshProfile();
          void loadDrafts();
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeRoot: {
    flex: 1,
    backgroundColor: "#FDFDFF",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(226, 232, 240, 0.8)",
    backgroundColor: "rgba(255, 255, 255, 0.92)",
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  backBtn: {
    width: 34,
    height: 34,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    backgroundColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
  },
  headerRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingVertical: 24,
    paddingBottom: 36,
  },
  /* Loading Skeleton */
  skelWrap: {
    gap: 20,
  },
  skelHeader: {
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(226, 232, 240, 0.8)",
    paddingBottom: 18,
  },
  skelPill: {
    width: 128,
    height: 24,
    borderRadius: 999,
    backgroundColor: "rgba(226, 232, 240, 0.8)",
  },
  skelTitle: {
    width: 210,
    height: 30,
    borderRadius: 10,
    backgroundColor: "rgba(226, 232, 240, 0.8)",
  },
  skelSub: {
    width: "85%",
    height: 16,
    borderRadius: 8,
    backgroundColor: "#f1f5f9",
  },
  skelSlotBox: {
    width: 155,
    height: 38,
    borderRadius: 14,
    backgroundColor: "rgba(226, 232, 240, 0.7)",
    marginTop: 4,
  },
  skelCard: {
    borderRadius: 24,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "rgba(226, 232, 240, 0.8)",
    overflow: "hidden",
  },
  skelThumb: {
    width: "100%",
    aspectRatio: 16 / 10,
    backgroundColor: "rgba(226, 232, 240, 0.8)",
  },
  skelBody: {
    padding: 18,
    gap: 10,
  },
  skelLineLg: {
    width: "65%",
    height: 18,
    borderRadius: 8,
    backgroundColor: "rgba(226, 232, 240, 0.8)",
  },
  skelLineMd: {
    width: "80%",
    height: 14,
    borderRadius: 6,
    backgroundColor: "#f1f5f9",
  },
  skelBtnsRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 6,
  },
  skelBtnPrimary: {
    flex: 1,
    height: 40,
    borderRadius: 12,
    backgroundColor: "rgba(226, 232, 240, 0.8)",
  },
  skelBtnDel: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "#f1f5f9",
  },
  /* Signed-out Gate Card */
  signedOutCard: {
    backgroundColor: "#ffffff",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    padding: 28,
    alignItems: "center",
    gap: 18,
    shadowColor: "#0f172a",
    shadowOpacity: 0.08,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
    marginTop: 14,
  },
  signedOutIconBox: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: "#eef2ff",
    borderWidth: 1,
    borderColor: "#c7d2fe",
    alignItems: "center",
    justifyContent: "center",
  },
  signedOutCopy: {
    alignItems: "center",
    gap: 6,
  },
  signedOutTitle: {
    fontSize: 20,
    fontWeight: "900",
    color: "#020617",
    textAlign: "center",
    letterSpacing: -0.3,
  },
  signedOutText: {
    fontSize: 12.5,
    lineHeight: 19,
    color: "#64748b",
    textAlign: "center",
  },
  googleContinueBtn: {
    width: "100%",
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: "#0f172a",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#0f172a",
    shadowOpacity: 0.14,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  googleContinueText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#ffffff",
  },
  /* Dark Pro Gate Card */
  proGateCard: {
    backgroundColor: "#020617",
    borderRadius: 24,
    borderWidth: 2,
    borderColor: "rgba(251, 191, 36, 0.7)",
    padding: 26,
    alignItems: "center",
    gap: 14,
    overflow: "hidden",
    shadowColor: "#000000",
    shadowOpacity: 0.22,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
    marginTop: 10,
  },
  proGateBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 4.5,
    borderRadius: 999,
    backgroundColor: "rgba(251, 191, 36, 0.2)",
    borderWidth: 1,
    borderColor: "rgba(251, 191, 36, 0.4)",
  },
  proGateBadgeText: {
    fontSize: 11,
    fontWeight: "900",
    color: "#fcd34d",
    letterSpacing: 0.5,
  },
  proGateTitle: {
    fontSize: 23,
    fontWeight: "900",
    color: "#ffffff",
    textAlign: "center",
    letterSpacing: -0.4,
  },
  proGateSub: {
    fontSize: 13,
    lineHeight: 20,
    color: "#cbd5e1",
    textAlign: "center",
  },
  proGateBold: {
    fontWeight: "800",
    color: "#ffffff",
  },
  proGateActions: {
    width: "100%",
    gap: 10,
    marginTop: 6,
  },
  proUpgradeBtnWrap: {
    width: "100%",
    borderRadius: 12,
    overflow: "hidden",
  },
  proUpgradeBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 13,
  },
  proUpgradeBtnText: {
    fontSize: 13,
    fontWeight: "900",
    color: "#ffffff",
  },
  proBrowseBtn: {
    width: "100%",
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    alignItems: "center",
    justifyContent: "center",
  },
  proBrowseBtnText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#ffffff",
  },
  /* Pro Drafts List View */
  proSectionWrap: {
    gap: 20,
  },
  proHeaderBlock: {
    borderBottomWidth: 1,
    borderBottomColor: "rgba(226, 232, 240, 0.8)",
    paddingBottom: 18,
    gap: 6,
  },
  proCloudBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: "#eef2ff",
    borderWidth: 1,
    borderColor: "#c7d2fe",
    marginBottom: 4,
  },
  proCloudBadgeText: {
    fontSize: 11.5,
    fontWeight: "700",
    color: "#4338ca",
  },
  pageTitle: {
    fontSize: 25,
    fontWeight: "900",
    color: "#020617",
    letterSpacing: -0.5,
  },
  pageSubtitle: {
    fontSize: 12.5,
    lineHeight: 18,
    color: "#64748b",
  },
  slotCounterPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    alignSelf: "flex-start",
    marginTop: 8,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 16,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    shadowColor: "#0f172a",
    shadowOpacity: 0.04,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  slotCounterLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#64748b",
  },
  slotCounterValue: {
    fontSize: 12,
    fontWeight: "900",
    color: "#020617",
  },
  slotCounterFull: {
    color: "#d97706",
  },
  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#fecaca",
    backgroundColor: "#fef2f2",
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  errorLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  errorText: {
    flex: 1,
    fontSize: 12,
    fontWeight: "600",
    color: "#b91c1c",
  },
  errorDismiss: {
    fontSize: 11.5,
    fontWeight: "700",
    color: "#b91c1c",
    textDecorationLine: "underline",
  },
  cardsList: {
    gap: 16,
  },
  draftCard: {
    borderRadius: 24,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    overflow: "hidden",
    shadowColor: "#0f172a",
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  draftThumbWrap: {
    width: "100%",
    aspectRatio: 16 / 10,
    backgroundColor: "#0f172a",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  draftThumbImg: {
    width: "100%",
    height: "100%",
  },
  templateOverlayBadge: {
    position: "absolute",
    top: 8,
    left: 8,
    maxWidth: "82%",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: "rgba(0, 0, 0, 0.72)",
  },
  templateOverlayText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#ffffff",
  },
  draftBody: {
    padding: 18,
    gap: 14,
  },
  draftTextGroup: {
    gap: 6,
  },
  draftTitle: {
    fontSize: 16,
    fontWeight: "900",
    color: "#020617",
  },
  draftMetaRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 6,
  },
  draftMetaItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  draftMetaDot: {
    fontSize: 11,
    color: "#94a3b8",
  },
  draftMetaText: {
    fontSize: 11.5,
    color: "#64748b",
  },
  draftActionsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  resumeBtnWrap: {
    flex: 1,
    borderRadius: 12,
    overflow: "hidden",
  },
  resumeBtnGrad: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 11,
    paddingHorizontal: 14,
  },
  resumeBtnText: {
    fontSize: 12.5,
    fontWeight: "700",
    color: "#ffffff",
  },
  deleteBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#fecaca",
    backgroundColor: "#fef2f2",
    alignItems: "center",
    justifyContent: "center",
  },
  emptySlotCard: {
    borderRadius: 24,
    borderWidth: 2,
    borderStyle: "dashed",
    borderColor: "#cbd5e1",
    backgroundColor: "rgba(248, 250, 252, 0.6)",
    paddingHorizontal: 24,
    paddingVertical: 30,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    minHeight: 190,
  },
  emptySlotIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#0f172a",
    shadowOpacity: 0.04,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  emptySlotCopy: {
    alignItems: "center",
    gap: 3,
    maxWidth: 280,
  },
  emptySlotTitle: {
    fontSize: 14,
    fontWeight: "900",
    color: "#1e293b",
    textAlign: "center",
  },
  emptySlotSub: {
    fontSize: 12,
    lineHeight: 18,
    color: "#64748b",
    textAlign: "center",
  },
  emptySlotBold: {
    fontWeight: "800",
    color: "#334155",
  },
  pressed: {
    opacity: 0.9,
    transform: [{ scale: 0.985 }],
  },
});
