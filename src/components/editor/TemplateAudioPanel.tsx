import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Slider from "@react-native-community/slider";
import { File } from "expo-file-system";
import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import {
  Check,
  Music,
  Pause,
  Play,
  RotateCcw,
  Search,
  UploadCloud,
  Volume2,
  VolumeX,
} from "lucide-react-native";
import { getMusicTracks, type MusicTrack } from "../../services/music";
import { resolveMediaUri } from "../../services/media";
import { runSafely } from "../../features/editor/previewGuards";

const GENRE_CHIPS = [
  { label: "All", query: "" },
  { label: "Pop", query: "pop" },
  { label: "Rock", query: "rock" },
  { label: "Phonk", query: "phonk" },
  { label: "Lo-Fi", query: "lofi" },
  { label: "Cinematic", query: "cinematic" },
] as const;

type Props = {
  templateAudioName: string;
  defaultAudioSrc: string;
  selectedAudioUri: string | null;
  selectedAudioTitle: string | null;
  audioVolume: number;
  muteMusic: boolean;
  onSelectAudio: (uri: string | null, title: string | null) => void;
  onChangeVolume: (volume: number) => void;
  onToggleMute: () => void;
};

export default function TemplateAudioPanel({
  templateAudioName,
  selectedAudioUri,
  selectedAudioTitle,
  audioVolume,
  muteMusic,
  onSelectAudio,
  onChangeVolume,
  onToggleMute,
}: Props) {
  const [tracks, setTracks] = useState<MusicTrack[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [activeGenre, setActiveGenre] = useState("All");
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [previewUri, setPreviewUri] = useState<string | null>(null);
  const [previewTrackId, setPreviewTrackId] = useState<string | null>(null);
  const [customUrlInput, setCustomUrlInput] = useState("");

  const previewPlayer = useAudioPlayer(
    previewUri ? resolveMediaUri(previewUri) : null,
    { updateInterval: 100 },
  );
  const previewStatus = useAudioPlayerStatus(previewPlayer);

  useEffect(() => {
    if (!previewUri) return;
    runSafely(() => {
      previewPlayer.volume = audioVolume;
      previewPlayer.play();
    });
    return () => {
      runSafely(() => previewPlayer.pause());
    };
  }, [previewUri, previewPlayer]);

  useEffect(() => {
    runSafely(() => {
      previewPlayer.volume = audioVolume;
    });
  }, [audioVolume, previewPlayer]);

  const loadTracks = useCallback(async (search: string, nextOffset = 0, append = false) => {
    try {
      setLoading(true);
      setError(null);
      const res = await getMusicTracks(search, nextOffset, 20);
      setTracks((prev) => (append ? [...prev, ...res.tracks] : res.tracks));
      setOffset(nextOffset + res.tracks.length);
      setHasMore(res.hasMore);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load music tracks.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTracks("", 0, false);
  }, [loadTracks]);

  async function handlePickDeviceAudio() {
    try {
      const picked = await File.pickFileAsync({
        mimeTypes: ["audio/*"],
        multipleFiles: false,
      });
      if (picked.canceled || !picked.result) return;
      const file = picked.result;
      const label = file.name || "Custom Audio Track";
      setPreviewUri(null);
      setPreviewTrackId(null);
      onSelectAudio(file.uri, label);
    } catch (err) {
      Alert.alert(
        "Audio Picker",
        err instanceof Error ? err.message : "Could not open audio file.",
      );
    }
  }

  function handleApplyUrl() {
    const trimmed = customUrlInput.trim();
    if (!trimmed) return;
    if (!/^https?:\/\//i.test(trimmed) && !trimmed.startsWith("/")) {
      Alert.alert("Invalid URL", "Enter a valid https:// audio URL.");
      return;
    }
    setPreviewUri(null);
    setPreviewTrackId(null);
    onSelectAudio(trimmed, trimmed.split("/").pop() || "Custom Audio URL");
    setCustomUrlInput("");
  }

  function togglePreview(track: MusicTrack) {
    if (previewTrackId === track.id && previewStatus.playing) {
      runSafely(() => previewPlayer.pause());
      setPreviewTrackId(null);
      setPreviewUri(null);
      return;
    }
    setPreviewTrackId(track.id);
    setPreviewUri(track.url);
  }

  const isCustomActive = Boolean(selectedAudioUri);
  const currentTrackLabel = isCustomActive
    ? selectedAudioTitle || "Custom Audio"
    : templateAudioName || "Template Original Audio";

  return (
    <View style={styles.container}>
      {/* Active Track & Volume Controls */}
      <View style={styles.activeCard}>
        <View style={styles.activeTopRow}>
          <View style={styles.activeIconBox}>
            <Music size={16} color="#6d28d9" />
          </View>
          <View style={styles.activeMeta}>
            <Text style={styles.activeEyebrow}>
              {isCustomActive ? "CUSTOM AUDIO SELECTED" : "TEMPLATE ORIGINAL AUDIO"}
            </Text>
            <Text style={styles.activeTitle} numberOfLines={1}>
              {currentTrackLabel}
            </Text>
          </View>
          {isCustomActive && (
            <Pressable
              onPress={() => onSelectAudio(null, null)}
              style={styles.resetPill}
            >
              <RotateCcw size={12} color="#6d28d9" />
              <Text style={styles.resetPillText}>Default</Text>
            </Pressable>
          )}
        </View>

        <View style={styles.volumeRow}>
          <Pressable onPress={onToggleMute} style={styles.muteBtn}>
            {muteMusic ? (
              <VolumeX size={16} color="#ef4444" />
            ) : (
              <Volume2 size={16} color="#475569" />
            )}
          </Pressable>
          <View style={styles.sliderWrap}>
            <Slider
              minimumValue={0}
              maximumValue={1}
              step={0.05}
              value={muteMusic ? 0 : audioVolume}
              onValueChange={onChangeVolume}
              minimumTrackTintColor="#7c3aed"
              maximumTrackTintColor="#e2e8f0"
              thumbTintColor="#7c3aed"
            />
          </View>
          <Text style={styles.volumePct}>
            {muteMusic ? "Muted" : `${Math.round(audioVolume * 100)}%`}
          </Text>
        </View>
      </View>

      {/* Pick Device Audio */}
      <Pressable onPress={handlePickDeviceAudio} style={styles.uploadButton}>
        <UploadCloud size={16} color="#6d28d9" />
        <Text style={styles.uploadButtonText}>
          Select Audio From Device (MP3 / M4A / WAV)
        </Text>
      </Pressable>

      {/* Paste Custom Audio URL */}
      <View style={styles.urlRow}>
        <TextInput
          value={customUrlInput}
          onChangeText={setCustomUrlInput}
          placeholder="Or paste custom MP3/M4A URL..."
          placeholderTextColor="#94a3b8"
          autoCapitalize="none"
          style={styles.urlInput}
        />
        <Pressable onPress={handleApplyUrl} style={styles.urlApplyBtn}>
          <Text style={styles.urlApplyText}>Use URL</Text>
        </Pressable>
      </View>

      {/* Music Library Search */}
      <View style={styles.searchSection}>
        <Text style={styles.sectionHeading}>Royalty-Free Music Library</Text>
        <View style={styles.searchBarRow}>
          <Search size={14} color="#94a3b8" />
          <TextInput
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={() => void loadTracks(query, 0, false)}
            placeholder="Search tracks, genres, moods..."
            placeholderTextColor="#94a3b8"
            style={styles.searchInput}
          />
          <Pressable
            onPress={() => void loadTracks(query, 0, false)}
            style={styles.searchBtn}
          >
            <Text style={styles.searchBtnText}>Search</Text>
          </Pressable>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.genreRow}
        >
          {GENRE_CHIPS.map((chip) => {
            const active = activeGenre === chip.label;
            return (
              <Pressable
                key={chip.label}
                onPress={() => {
                  setActiveGenre(chip.label);
                  setQuery(chip.query);
                  void loadTracks(chip.query, 0, false);
                }}
                style={[styles.genreChip, active && styles.genreChipActive]}
              >
                <Text
                  style={[
                    styles.genreChipText,
                    active && styles.genreChipTextActive,
                  ]}
                >
                  {chip.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Track List */}
      {loading && tracks.length === 0 ? (
        <View style={styles.centerState}>
          <ActivityIndicator color="#7c3aed" />
          <Text style={styles.stateText}>Loading royalty-free music...</Text>
        </View>
      ) : error ? (
        <View style={styles.centerState}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable
            onPress={() => void loadTracks(query, 0, false)}
            style={styles.retryBtn}
          >
            <Text style={styles.retryText}>Retry</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.trackList}>
          {tracks.map((track) => {
            const isSelected = selectedAudioUri === track.url;
            const isPlaying = previewTrackId === track.id && previewStatus.playing;
            return (
              <View
                key={track.id}
                style={[styles.trackRow, isSelected && styles.trackRowSelected]}
              >
                <Pressable
                  onPress={() => togglePreview(track)}
                  style={[styles.playBtn, isPlaying && styles.playBtnActive]}
                >
                  {isPlaying ? (
                    <Pause size={14} color="#FFFFFF" />
                  ) : (
                    <Play size={14} color="#334155" />
                  )}
                </Pressable>
                <View style={styles.trackInfo}>
                  <Text style={styles.trackTitle} numberOfLines={1}>
                    {track.title}
                  </Text>
                  <Text style={styles.trackSub} numberOfLines={1}>
                    {track.artist} • {track.duration}
                  </Text>
                </View>
                <Pressable
                  onPress={() => {
                    setPreviewUri(null);
                    setPreviewTrackId(null);
                    onSelectAudio(track.url, `${track.title} — ${track.artist}`);
                  }}
                  style={[
                    styles.selectBtn,
                    isSelected && styles.selectBtnActive,
                  ]}
                >
                  {isSelected && <Check size={12} color="#FFFFFF" />}
                  <Text
                    style={[
                      styles.selectBtnText,
                      isSelected && styles.selectBtnTextActive,
                    ]}
                  >
                    {isSelected ? "Selected" : "Use"}
                  </Text>
                </Pressable>
              </View>
            );
          })}

          {hasMore && (
            <Pressable
              onPress={() => void loadTracks(query, offset, true)}
              style={styles.loadMoreBtn}
            >
              {loading ? (
                <ActivityIndicator size="small" color="#6d28d9" />
              ) : (
                <Text style={styles.loadMoreText}>Load More Tracks</Text>
              )}
            </Pressable>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12, paddingVertical: 8 },
  activeCard: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#ddd6fe",
    backgroundColor: "#f5f3ff",
    padding: 12,
    gap: 10,
  },
  activeTopRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  activeIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: "#ede9fe",
    alignItems: "center",
    justifyContent: "center",
  },
  activeMeta: { flex: 1 },
  activeEyebrow: {
    fontSize: 9.5,
    fontWeight: "800",
    color: "#6d28d9",
    letterSpacing: 0.6,
  },
  activeTitle: { fontSize: 13, fontWeight: "800", color: "#0f172a", marginTop: 1 },
  resetPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#ddd6fe",
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  resetPillText: { fontSize: 11, fontWeight: "800", color: "#6d28d9" },
  volumeRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  muteBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
  },
  sliderWrap: { flex: 1 },
  volumePct: {
    width: 44,
    textAlign: "right",
    fontSize: 11,
    fontWeight: "700",
    color: "#475569",
  },
  uploadButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 13,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: "#a78bfa",
    backgroundColor: "#faf5ff",
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  uploadButtonText: { fontSize: 12, fontWeight: "800", color: "#6d28d9" },
  urlRow: { flexDirection: "row", gap: 8, alignItems: "center" },
  urlInput: {
    flex: 1,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    backgroundColor: "#f8fafc",
    paddingHorizontal: 11,
    paddingVertical: 8,
    fontSize: 12,
    color: "#0f172a",
  },
  urlApplyBtn: {
    borderRadius: 11,
    backgroundColor: "#0f172a",
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  urlApplyText: { fontSize: 11.5, fontWeight: "800", color: "#ffffff" },
  searchSection: { gap: 8, marginTop: 4 },
  sectionHeading: { fontSize: 12, fontWeight: "800", color: "#334155" },
  searchBarRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    backgroundColor: "#ffffff",
    paddingLeft: 10,
    paddingRight: 5,
    paddingVertical: 4,
  },
  searchInput: { flex: 1, fontSize: 12, color: "#0f172a", paddingVertical: 5 },
  searchBtn: {
    borderRadius: 8,
    backgroundColor: "#7c3aed",
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  searchBtnText: { fontSize: 11, fontWeight: "800", color: "#ffffff" },
  genreRow: { gap: 6, paddingVertical: 2 },
  genreChip: {
    borderRadius: 999,
    backgroundColor: "#f1f5f9",
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  genreChipActive: { backgroundColor: "#7c3aed" },
  genreChipText: { fontSize: 11, fontWeight: "700", color: "#475569" },
  genreChipTextActive: { color: "#ffffff" },
  trackList: { gap: 8 },
  trackRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    backgroundColor: "#ffffff",
    padding: 9,
  },
  trackRowSelected: { borderColor: "#7c3aed", backgroundColor: "#f5f3ff" },
  playBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: "#f1f5f9",
    alignItems: "center",
    justifyContent: "center",
  },
  playBtnActive: { backgroundColor: "#7c3aed" },
  trackInfo: { flex: 1, minWidth: 0 },
  trackTitle: { fontSize: 12.5, fontWeight: "800", color: "#0f172a" },
  trackSub: { fontSize: 10.5, color: "#64748b", marginTop: 1 },
  selectBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: 9,
    backgroundColor: "#f1f5f9",
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  selectBtnActive: { backgroundColor: "#10b981" },
  selectBtnText: { fontSize: 11, fontWeight: "800", color: "#334155" },
  selectBtnTextActive: { color: "#ffffff" },
  loadMoreBtn: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    borderRadius: 11,
    backgroundColor: "#f5f3ff",
  },
  loadMoreText: { fontSize: 12, fontWeight: "800", color: "#6d28d9" },
  centerState: { alignItems: "center", paddingVertical: 20, gap: 8 },
  stateText: { fontSize: 12, color: "#64748b", fontWeight: "600" },
  errorText: { fontSize: 12, color: "#dc2626", fontWeight: "600", textAlign: "center" },
  retryBtn: {
    borderRadius: 9,
    backgroundColor: "#0f172a",
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  retryText: { fontSize: 11.5, fontWeight: "800", color: "#ffffff" },
});
