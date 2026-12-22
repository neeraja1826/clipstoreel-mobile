import { apiRequest } from "./api";

export type MusicTrack = {
  id: string;
  title: string;
  artist: string;
  tag: string;
  duration: string;
  url: string;
};

export function getMusicTracks(query = "", offset = 0, limit = 15) {
  // Build the query string by hand: React Native's URLSearchParams polyfill
  // does not implement every method on all runtimes.
  const parts = [
    `offset=${encodeURIComponent(String(offset))}`,
    `limit=${encodeURIComponent(String(limit))}`,
  ];
  if (query.trim()) parts.push(`q=${encodeURIComponent(query.trim())}`);
  return apiRequest<{ tracks: MusicTrack[]; hasMore: boolean }>(
    `/api/music?${parts.join("&")}`,
  );
}
