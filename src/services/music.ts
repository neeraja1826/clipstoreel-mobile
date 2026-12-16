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
  const params = new URLSearchParams({
    offset: String(offset),
    limit: String(limit),
  });
  if (query.trim()) params.set("q", query.trim());
  return apiRequest<{ tracks: MusicTrack[]; hasMore: boolean }>(
    `/api/music?${params.toString()}`,
  );
}
