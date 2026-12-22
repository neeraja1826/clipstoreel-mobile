import { resolveMediaUriSafe } from "../../services/media";
import { FEATURED_V1_ENTRIES } from "./featuredV1Templates";
import { TRENDING_V1_ENTRIES_A } from "./trendingV1TemplatesA";
import { TRENDING_V1_ENTRIES_B } from "./trendingV1TemplatesB";
import type { V1TemplateEntry } from "./v1Types";

function resolveAssetPreserveTag(raw: string): string {
  const match = /(#(?:video|image))$/i.exec(raw);
  const tag = match ? match[1] : "";
  const resolved = resolveMediaUriSafe(raw) || raw;
  return tag && !resolved.endsWith(tag) ? `${resolved}${tag}` : resolved;
}

function hydrateV1EntryUrls(entry: V1TemplateEntry): V1TemplateEntry {
  const { template, spec } = entry;
  return {
    template: {
      ...template,
      thumbnail: resolveMediaUriSafe(template.thumbnail) || template.thumbnail,
      previewSnippet:
        resolveMediaUriSafe(template.previewSnippet) || template.previewSnippet,
      previewVideo:
        resolveMediaUriSafe(template.previewVideo) || template.previewVideo,
      defaultMedia: template.defaultMedia.map(resolveAssetPreserveTag),
    },
    spec,
  };
}

export const ALL_V1_ENTRIES: V1TemplateEntry[] = [
  ...FEATURED_V1_ENTRIES,
  ...TRENDING_V1_ENTRIES_A,
  ...TRENDING_V1_ENTRIES_B,
].map(hydrateV1EntryUrls);

export const FEATURED_V1_TEMPLATES = ALL_V1_ENTRIES.filter(
  (entry) => entry.template.isFeatured,
).map((entry) => entry.template);

export const TRENDING_V1_TEMPLATES = ALL_V1_ENTRIES.filter(
  (entry) => entry.template.isTrending,
).map((entry) => entry.template);

export const LOCAL_V1_TEMPLATES: Record<string, V1TemplateEntry> =
  Object.fromEntries(ALL_V1_ENTRIES.map((entry) => [entry.template.id, entry]));
