import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  FolderOpen,
  Save,
  Trash2,
  X,
} from "lucide-react-native";
import type { DraftLimitItem } from "../services/drafts";

interface SaveDraftModalProps {
  isOpen: boolean;
  onClose: () => void;
  templateTitle: string;
  activeDraftId: string | null;
  initialDraftTitle: string;
  isSaving: boolean;
  saveProgress: string | null;
  errorMsg: string | null;
  savedNotice: string | null;
  limitState: {
    maxSlots: number;
    drafts: DraftLimitItem[];
  } | null;
  onConfirmSave: (title: string) => void;
  onDeleteExistingDraft: (draftId: string) => Promise<void>;
}

function formatUpdated(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export const SaveDraftModal: React.FC<SaveDraftModalProps> = ({
  isOpen,
  onClose,
  templateTitle,
  activeDraftId,
  initialDraftTitle,
  isSaving,
  saveProgress,
  errorMsg,
  savedNotice,
  limitState,
  onConfirmSave,
  onDeleteExistingDraft,
}) => {
  const [titleInput, setTitleInput] = useState(initialDraftTitle);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setTitleInput(initialDraftTitle || `${templateTitle} Draft`);
      setDeletingId(null);
    }
  }, [isOpen, initialDraftTitle, templateTitle]);

  const isLimitReached = Boolean(limitState && limitState.drafts.length > 0);

  const handleSubmit = () => {
    if (isSaving) return;
    const finalTitle = titleInput.trim() || `${templateTitle} Draft`;
    onConfirmSave(finalTitle);
  };

  const handleDelete = async (id: string) => {
    if (deletingId) return;
    setDeletingId(id);
    try {
      await onDeleteExistingDraft(id);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <Modal
      visible={isOpen}
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (!isSaving) onClose();
      }}
    >
      <Pressable
        style={styles.backdrop}
        onPress={() => {
          if (!isSaving) onClose();
        }}
      >
        <Pressable onPress={(e) => e.stopPropagation()} style={styles.card}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View
                style={[
                  styles.headerIcon,
                  isLimitReached ? styles.headerIconAmber : styles.headerIconPurple,
                ]}
              >
                {isLimitReached ? (
                  <FolderOpen size={16} color="#b45309" />
                ) : (
                  <Save size={16} color="#7e22ce" />
                )}
              </View>
              <View style={styles.headerCopy}>
                <Text style={styles.headerTitle} numberOfLines={1}>
                  {isLimitReached
                    ? `Draft Limit Reached (${limitState!.drafts.length}/${limitState!.maxSlots})`
                    : activeDraftId
                      ? "Update Cloud Draft"
                      : "Save Cloud Draft"}
                </Text>
                <Text style={styles.headerSubtitle} numberOfLines={1}>
                  {isLimitReached
                    ? "Delete 1 existing draft to free a slot"
                    : "Saves uploaded media, order, outro & text edits"}
                </Text>
              </View>
            </View>

            <Pressable
              disabled={isSaving}
              onPress={onClose}
              style={styles.closeBtn}
            >
              <X size={16} color="#64748b" />
            </Pressable>
          </View>

          <View style={styles.body}>
            {savedNotice ? (
              <View style={styles.successBlock}>
                <View style={styles.successIconBox}>
                  <CheckCircle2 size={24} color="#059669" />
                </View>
                <Text style={styles.successTitle}>Draft Saved to Cloud!</Text>
                <Text style={styles.successCopy}>{savedNotice}</Text>

                <View style={styles.rowBtns}>
                  <Pressable onPress={onClose} style={styles.darkBtn}>
                    <Text style={styles.darkBtnText}>Keep Editing</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      onClose();
                      router.push("/(tabs)/drafts");
                    }}
                    style={styles.outlineBtn}
                  >
                    <Text style={styles.outlineBtnText}>View My Drafts</Text>
                  </Pressable>
                </View>
              </View>
            ) : isLimitReached ? (
              <View style={styles.limitBlock}>
                <View style={styles.limitAlert}>
                  <Text style={styles.limitAlertText}>
                    Your Pro plan includes up to{" "}
                    <Text style={styles.bold}>
                      {limitState!.maxSlots} cloud drafts
                    </Text>
                    . Delete one draft below to save this project without losing
                    your current uploads.
                  </Text>
                </View>

                <View style={styles.limitList}>
                  {limitState!.drafts.map((item) => {
                    const isDel = deletingId === item.id;
                    return (
                      <View key={item.id} style={styles.limitRow}>
                        <View style={styles.limitItemCopy}>
                          <Text style={styles.limitItemTitle} numberOfLines={1}>
                            {item.title}
                          </Text>
                          <Text style={styles.limitItemMeta} numberOfLines={1}>
                            {item.template_id} • {formatUpdated(item.updated_at)}
                          </Text>
                        </View>
                        <Pressable
                          disabled={Boolean(deletingId)}
                          onPress={() => handleDelete(item.id)}
                          style={styles.deleteBtn}
                        >
                          {isDel ? (
                            <ActivityIndicator size="small" color="#b91c1c" />
                          ) : (
                            <>
                              <Trash2 size={12} color="#b91c1c" />
                              <Text style={styles.deleteBtnText}>Delete</Text>
                            </>
                          )}
                        </Pressable>
                      </View>
                    );
                  })}
                </View>

                {errorMsg && (
                  <View style={styles.errorBox}>
                    <AlertCircle size={14} color="#b91c1c" />
                    <Text style={styles.errorText}>{errorMsg}</Text>
                  </View>
                )}

                <View style={styles.limitFooter}>
                  <Pressable
                    onPress={() => {
                      onClose();
                      router.push("/(tabs)/drafts");
                    }}
                    style={styles.openDraftsLink}
                  >
                    <Text style={styles.openDraftsText}>Open My Drafts</Text>
                    <ExternalLink size={12} color="#7e22ce" />
                  </Pressable>
                  <Pressable onPress={onClose} style={styles.cancelSmallBtn}>
                    <Text style={styles.cancelSmallText}>Cancel</Text>
                  </Pressable>
                </View>
              </View>
            ) : (
              <View style={styles.form}>
                <View style={styles.field}>
                  <Text style={styles.fieldLabel}>Draft Name</Text>
                  <TextInput
                    value={titleInput}
                    onChangeText={setTitleInput}
                    maxLength={100}
                    editable={!isSaving}
                    placeholder={`${templateTitle} Draft`}
                    placeholderTextColor="#94a3b8"
                    style={styles.input}
                  />
                </View>

                {isSaving && saveProgress && (
                  <View style={styles.progressBox}>
                    <ActivityIndicator size="small" color="#7c3aed" />
                    <Text style={styles.progressText}>{saveProgress}</Text>
                  </View>
                )}

                {errorMsg && (
                  <View style={styles.errorBox}>
                    <AlertCircle size={14} color="#b91c1c" />
                    <Text style={styles.errorText}>{errorMsg}</Text>
                  </View>
                )}

                <View style={styles.rowBtns}>
                  <Pressable
                    disabled={isSaving}
                    onPress={onClose}
                    style={styles.outlineBtn}
                  >
                    <Text style={styles.outlineBtnText}>Cancel</Text>
                  </Pressable>

                  <Pressable
                    disabled={isSaving}
                    onPress={handleSubmit}
                    style={styles.saveGradWrap}
                  >
                    <LinearGradient
                      colors={["#7c3aed", "#4f46e5"]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                      style={styles.saveGradBtn}
                    >
                      {isSaving ? (
                        <>
                          <ActivityIndicator size="small" color="#FFFFFF" />
                          <Text style={styles.saveGradText}>Saving...</Text>
                        </>
                      ) : (
                        <>
                          <Save size={14} color="#FFFFFF" />
                          <Text style={styles.saveGradText}>
                            {activeDraftId ? "Update Draft" : "Save Draft"}
                          </Text>
                        </>
                      )}
                    </LinearGradient>
                  </Pressable>
                </View>
              </View>
            )}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(2,6,23,0.7)",
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
  },
  card: {
    width: "100%",
    maxWidth: 400,
    borderRadius: 24,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.25,
    shadowRadius: 30,
    elevation: 18,
  },
  header: {
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#f1f5f9",
    backgroundColor: "rgba(248,250,252,0.9)",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  headerIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  headerIconAmber: { backgroundColor: "#fef3c7" },
  headerIconPurple: { backgroundColor: "#f3e8ff" },
  headerCopy: { flex: 1, minWidth: 0 },
  headerTitle: { color: "#020617", fontSize: 13.5, fontWeight: "900" },
  headerSubtitle: { color: "#64748b", fontSize: 10.5 },
  closeBtn: { padding: 6, borderRadius: 999 },
  body: { padding: 20 },
  successBlock: { alignItems: "center", gap: 10 },
  successIconBox: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: "#ecfdf5",
    borderWidth: 1,
    borderColor: "#a7f3d0",
    alignItems: "center",
    justifyContent: "center",
  },
  successTitle: { color: "#020617", fontSize: 16, fontWeight: "900" },
  successCopy: { color: "#64748b", fontSize: 12, textAlign: "center", lineHeight: 17 },
  rowBtns: { flexDirection: "row", gap: 8, width: "100%", marginTop: 6 },
  darkBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: "#0f172a",
    alignItems: "center",
  },
  darkBtnText: { color: "#FFFFFF", fontSize: 12, fontWeight: "800" },
  outlineBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    backgroundColor: "#FFFFFF",
    alignItems: "center",
  },
  outlineBtnText: { color: "#334155", fontSize: 12, fontWeight: "800" },
  limitBlock: { gap: 12 },
  limitAlert: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#fde68a",
    backgroundColor: "rgba(255,251,235,0.9)",
    padding: 12,
  },
  limitAlertText: { color: "#78350f", fontSize: 11.5, lineHeight: 17 },
  bold: { fontWeight: "900" },
  limitList: { gap: 8 },
  limitRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    backgroundColor: "rgba(248,250,252,0.8)",
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  limitItemCopy: { flex: 1, minWidth: 0 },
  limitItemTitle: { color: "#0f172a", fontSize: 12, fontWeight: "800" },
  limitItemMeta: { color: "#64748b", fontSize: 10, marginTop: 2 },
  deleteBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: "#fef2f2",
    borderWidth: 1,
    borderColor: "#fecaca",
  },
  deleteBtnText: { color: "#b91c1c", fontSize: 11, fontWeight: "800" },
  limitFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 4,
  },
  openDraftsLink: { flexDirection: "row", alignItems: "center", gap: 4 },
  openDraftsText: { color: "#7e22ce", fontSize: 11, fontWeight: "800" },
  cancelSmallBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  cancelSmallText: { color: "#334155", fontSize: 11.5, fontWeight: "800" },
  form: { gap: 12 },
  field: { gap: 6 },
  fieldLabel: {
    color: "#64748b",
    fontSize: 10.5,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  input: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    backgroundColor: "#f8fafc",
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: "#0f172a",
    fontSize: 12.5,
    fontWeight: "700",
  },
  progressBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e9d5ff",
    backgroundColor: "#faf5ff",
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  progressText: { color: "#6b21a8", fontSize: 12, fontWeight: "700" },
  errorBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 7,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#fecaca",
    backgroundColor: "#fef2f2",
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  errorText: { flex: 1, color: "#b91c1c", fontSize: 11, fontWeight: "700" },
  saveGradWrap: { flex: 1, borderRadius: 12, overflow: "hidden" },
  saveGradBtn: {
    paddingVertical: 11,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  saveGradText: { color: "#FFFFFF", fontSize: 12, fontWeight: "800" },
});
