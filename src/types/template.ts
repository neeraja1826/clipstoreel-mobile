import type { TemplateSpecV1 } from "../engine/templateSpec";
import type { TemplateSpecV2 } from "../engine/templateSpecV2";

export type { TemplateSpecV1 } from "../engine/templateSpec";
export type { AnyTemplateSpec, TemplateSpecV2 } from "../engine/templateSpecV2";

export interface TemplateItem {
  id: string;
  title: string;
  subtitle: string;
  bpm: string;
  category: string;
  tag: string;
  keywords: string[];
  duration: string;
  cutsCount: number;
  maxSlots: number;
  slotLabels: string[];
  mediaType: "photos" | "videos" | "mixed";
  requiredMediaLabel: string;
  thumbnail: string;
  previewSnippet: string;
  previewVideo: string;
  defaultMedia: string[];
  audioName: string;
  badgeColor: string;
  igCaption: string;
  engineType: "json_v1" | "json_v2" | "legacy";
  schemaVersion: number;
  minEngineVersion: number;
  isPremium: boolean;
  isFeatured: boolean;
  isTrending: boolean;
  isMobileReady: boolean;
  displayOrder: number | null;
  updatedAt: string;
}

export interface TemplateCatalogResponse {
  platform: "mobile";
  count: number;
  templates: TemplateItem[];
}

export interface TemplateDetailResponse {
  template: TemplateItem;
  spec: TemplateSpecV1 | TemplateSpecV2;
}
