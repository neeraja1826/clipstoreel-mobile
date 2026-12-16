import React, { useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import {
  CheckCircle2,
  Gift,
  MessageCircle,
  Send,
  Sparkles,
  X,
} from "lucide-react-native";
import {
  submitDropoffFeedback,
  suppressFeedbackLocally,
  type FeedbackReasonCode,
  type FeedbackTriggerSource,
} from "../services/growth";

interface UpgradeFeedbackModalProps {
  isOpen: boolean;
  onClose: () => void;
  triggerSource: FeedbackTriggerSource;
  referralEnabled?: boolean;
  onOpenInviteModal?: () => void;
}

const FEEDBACK_OPTIONS: {
  code: FeedbackReasonCode;
  label: string;
  hint: string;
}[] = [
  {
    code: "price_high",
    label: "Price feels too high right now",
    hint: "I'd prefer a lower price or smaller pack",
  },
  {
    code: "need_more_templates",
    label: "Need more templates for this price",
    hint: "Looking for more trending / Pro styles",
  },
  {
    code: "only_need_few",
    label: "I only need 1–2 reels right now",
    hint: "10 exports is more than I need today",
  },
  {
    code: "payment_issue",
    label: "Payment / UPI failed or had an issue",
    hint: "Couldn't complete checkout smoothly",
  },
  {
    code: "just_exploring",
    label: "Just exploring for now",
    hint: "Not ready to upgrade yet",
  },
  {
    code: "other",
    label: "Other reason",
    hint: "Tell us what would make Pro worth it",
  },
];

export const UpgradeFeedbackModal: React.FC<UpgradeFeedbackModalProps> = ({
  isOpen,
  onClose,
  triggerSource,
  referralEnabled = true,
  onOpenInviteModal,
}) => {
  const [selected, setSelected] = useState<FeedbackReasonCode | null>(null);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submittedReason, setSubmittedReason] =
    useState<FeedbackReasonCode | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleDismiss = () => {
    if (submitting) return;
    if (!submittedReason) {
      void suppressFeedbackLocally(7);
    }
    onClose();
  };

  const handleSubmit = async () => {
    if (!selected || submitting) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await submitDropoffFeedback({
        reasonCode: selected,
        comment: comment.trim() || undefined,
        triggerSource,
      });
      await suppressFeedbackLocally(30);
      setSubmittedReason(selected);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not save feedback.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const commentPlaceholder =
    selected === "need_more_templates"
      ? "Which trending reel style or song should we add next? (optional)"
      : selected === "price_high"
        ? "What price or pack size feels fair to you? (optional)"
        : selected === "payment_issue"
          ? "Tell us which payment method failed (UPI/Card) (optional)"
          : "Anything else we can improve? (optional, max 300 chars)";

  return (
    <Modal
      visible={isOpen}
      transparent
      animationType="fade"
      onRequestClose={handleDismiss}
    >
      <Pressable style={styles.backdrop} onPress={handleDismiss}>
        <Pressable onPress={(e) => e.stopPropagation()} style={styles.card}>
          <ScrollView showsVerticalScrollIndicator={false}>
            <LinearGradient
              colors={["#020617", "#1e1b4b", "#3b0764"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.header}
            >
              <Pressable
                disabled={submitting}
                onPress={handleDismiss}
                style={styles.closeBtn}
              >
                <X size={16} color="#FFFFFF" />
              </Pressable>

              <View style={styles.badge}>
                <Sparkles size={11} color="#fcd34d" />
                <Text style={styles.badgeText}>Quick 5-Second Question</Text>
              </View>

              <Text style={styles.title}>
                {submittedReason
                  ? "Thanks for helping us improve!"
                  : "What stopped you from going Pro?"}
              </Text>
              {!submittedReason && (
                <Text style={styles.subtitle}>
                  Your honest answer directly shapes our next templates &amp;
                  packs.
                </Text>
              )}
            </LinearGradient>

            <View style={styles.body}>
              {submittedReason ? (
                <View style={styles.thankBlock}>
                  <View style={styles.thankIcon}>
                    <CheckCircle2 size={24} color="#059669" />
                  </View>

                  {submittedReason === "need_more_templates" ? (
                    <>
                      <Text style={styles.thankTitle}>
                        New Templates Drop Every Week!
                      </Text>
                      <Text style={styles.thankCopy}>
                        We add fresh trending &amp; Pro beat-synced templates
                        every week — and all future Pro templates unlock
                        automatically when you upgrade.
                      </Text>
                    </>
                  ) : submittedReason === "price_high" ||
                    submittedReason === "only_need_few" ? (
                    <>
                      <Text style={styles.thankTitle}>
                        Want Free Watermark-Free Exports Instead?
                      </Text>
                      <Text style={styles.thankCopy}>
                        Got it — we&apos;re reviewing more flexible packs.
                        Meanwhile, you can earn{" "}
                        <Text style={styles.emeraldBold}>
                          +1 Free Clean Export
                        </Text>{" "}
                        for every friend who tries Clips to Reel!
                      </Text>
                    </>
                  ) : submittedReason === "payment_issue" ? (
                    <>
                      <Text style={styles.thankTitle}>
                        Need Quick Help With Checkout?
                      </Text>
                      <Text style={styles.thankCopy}>
                        Message our Hyderabad team on WhatsApp and we&apos;ll
                        get your Pro credits sorted right away.
                      </Text>
                    </>
                  ) : (
                    <>
                      <Text style={styles.thankTitle}>Feedback Received</Text>
                      <Text style={styles.thankCopy}>
                        Thanks for sharing! Keep enjoying your free templates
                        and Custom Studio anytime.
                      </Text>
                    </>
                  )}

                  {(submittedReason === "price_high" ||
                    submittedReason === "only_need_few") &&
                    referralEnabled &&
                    onOpenInviteModal && (
                      <Pressable
                        onPress={() => {
                          onOpenInviteModal();
                          onClose();
                        }}
                        style={styles.inviteBtnWrap}
                      >
                        <LinearGradient
                          colors={["#7c3aed", "#4f46e5"]}
                          start={{ x: 0, y: 0 }}
                          end={{ x: 1, y: 0 }}
                          style={styles.inviteBtn}
                        >
                          <Gift size={15} color="#FFFFFF" />
                          <Text style={styles.inviteBtnText}>
                            Invite a Friend &amp; Get +1 Free Clean Export
                          </Text>
                        </LinearGradient>
                      </Pressable>
                    )}

                  {submittedReason === "payment_issue" && (
                    <Pressable
                      onPress={() =>
                        Linking.openURL(
                          "https://wa.me/919014068181?text=Hi%20Clips%20to%20Reel%20team%2C%20I%20faced%20an%20issue%20while%20upgrading%20to%20Pro.",
                        )
                      }
                      style={styles.waBtn}
                    >
                      <MessageCircle size={15} color="#FFFFFF" />
                      <Text style={styles.waBtnText}>
                        Chat on WhatsApp Support
                      </Text>
                    </Pressable>
                  )}

                  <Pressable onPress={onClose} style={styles.doneBtn}>
                    <Text style={styles.doneBtnText}>Done</Text>
                  </Pressable>
                </View>
              ) : (
                <View style={styles.form}>
                  <View style={styles.optList}>
                    {FEEDBACK_OPTIONS.map((opt) => {
                      const active = selected === opt.code;
                      return (
                        <Pressable
                          key={opt.code}
                          onPress={() => setSelected(opt.code)}
                          style={[
                            styles.optCard,
                            active && styles.optCardActive,
                          ]}
                        >
                          <View style={styles.optRow}>
                            <Text style={styles.optLabel}>{opt.label}</Text>
                            <View
                              style={[
                                styles.radio,
                                active && styles.radioActive,
                              ]}
                            >
                              {active && <View style={styles.radioDot} />}
                            </View>
                          </View>
                          <Text style={styles.optHint}>{opt.hint}</Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  {selected === "need_more_templates" && (
                    <View style={styles.infoNote}>
                      <Text style={styles.infoNoteText}>
                        Heads up: we add new trending &amp; Pro templates every
                        week! Drop any reel trend you want below.
                      </Text>
                    </View>
                  )}

                  {selected && (
                    <View style={styles.commentWrap}>
                      <TextInput
                        value={comment}
                        onChangeText={setComment}
                        maxLength={300}
                        multiline
                        numberOfLines={2}
                        placeholder={commentPlaceholder}
                        placeholderTextColor="#94a3b8"
                        style={styles.textarea}
                      />
                      <Text style={styles.charCount}>{comment.length}/300</Text>
                    </View>
                  )}

                  {errorMsg && <Text style={styles.errorText}>{errorMsg}</Text>}

                  <View style={styles.actions}>
                    <Pressable
                      disabled={submitting}
                      onPress={handleDismiss}
                      style={styles.skipBtn}
                    >
                      <Text style={styles.skipText}>Skip</Text>
                    </Pressable>
                    <Pressable
                      disabled={!selected || submitting}
                      onPress={handleSubmit}
                      style={[
                        styles.submitBtn,
                        (!selected || submitting) && styles.disabled,
                      ]}
                    >
                      {submitting ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <Send size={13} color="#FFFFFF" />
                      )}
                      <Text style={styles.submitText}>Send Feedback</Text>
                    </Pressable>
                  </View>
                </View>
              )}
            </View>
          </ScrollView>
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
    maxWidth: 400,
    maxHeight: "90%",
    borderRadius: 24,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    overflow: "hidden",
  },
  header: { padding: 20, position: "relative" },
  closeBtn: {
    position: "absolute",
    top: 14,
    right: 14,
    padding: 6,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.15)",
  },
  badge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.1)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.15)",
    marginBottom: 8,
  },
  badgeText: {
    color: "#e9d5ff",
    fontSize: 9.5,
    fontWeight: "800",
    textTransform: "uppercase",
  },
  title: { color: "#FFFFFF", fontSize: 17.5, fontWeight: "900", paddingRight: 28 },
  subtitle: { marginTop: 4, color: "#cbd5e1", fontSize: 11.5 },
  body: { padding: 18 },
  thankBlock: { alignItems: "center", gap: 12 },
  thankIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: "#ecfdf5",
    borderWidth: 1,
    borderColor: "#a7f3d0",
    alignItems: "center",
    justifyContent: "center",
  },
  thankTitle: { color: "#020617", fontSize: 14, fontWeight: "900", textAlign: "center" },
  thankCopy: { color: "#475569", fontSize: 12, lineHeight: 17.5, textAlign: "center" },
  emeraldBold: { color: "#047857", fontWeight: "800" },
  inviteBtnWrap: { width: "100%", borderRadius: 12, overflow: "hidden" },
  inviteBtn: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },
  inviteBtnText: { color: "#FFFFFF", fontSize: 12, fontWeight: "900" },
  waBtn: {
    width: "100%",
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: "#059669",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },
  waBtnText: { color: "#FFFFFF", fontSize: 12, fontWeight: "900" },
  doneBtn: {
    width: "100%",
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: "#f1f5f9",
    alignItems: "center",
  },
  doneBtnText: { color: "#334155", fontSize: 12, fontWeight: "800" },
  form: { gap: 12 },
  optList: { gap: 8 },
  optCard: {
    borderRadius: 15,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 13,
    paddingVertical: 10,
  },
  optCardActive: {
    borderColor: "#7c3aed",
    backgroundColor: "rgba(250,245,255,0.75)",
  },
  optRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  optLabel: { flex: 1, color: "#0f172a", fontSize: 12, fontWeight: "800" },
  radio: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: "#cbd5e1",
    alignItems: "center",
    justifyContent: "center",
  },
  radioActive: { borderColor: "#7c3aed", backgroundColor: "#7c3aed" },
  radioDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: "#FFFFFF" },
  optHint: { color: "#64748b", fontSize: 10.5, marginTop: 2 },
  infoNote: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#c7d2fe",
    backgroundColor: "rgba(238,242,255,0.7)",
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  infoNoteText: { color: "#312e81", fontSize: 11, fontWeight: "700", lineHeight: 16 },
  commentWrap: { gap: 3 },
  textarea: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    backgroundColor: "rgba(248,250,252,0.7)",
    paddingHorizontal: 12,
    paddingVertical: 9,
    minHeight: 62,
    textAlignVertical: "top",
    color: "#1e293b",
    fontSize: 12,
  },
  charCount: { color: "#94a3b8", fontSize: 10, textAlign: "right" },
  errorText: { color: "#dc2626", fontSize: 11, fontWeight: "700" },
  actions: { flexDirection: "row", gap: 8, paddingTop: 2 },
  skipBtn: {
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  skipText: { color: "#475569", fontSize: 12, fontWeight: "800" },
  submitBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: "#020617",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  submitText: { color: "#FFFFFF", fontSize: 12, fontWeight: "800" },
  disabled: { opacity: 0.45 },
});
