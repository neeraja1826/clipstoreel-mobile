import { apiRequest } from "./api";
import type {
  TemplateCatalogResponse,
  TemplateDetailResponse,
  TemplateItem,
} from "../types/template";
import {
  TEMPLATE_SPEC_V2_ENGINE_VERSION,
  validateTemplateSpecV2,
} from "../engine/templateSpecV2";
import { ALL_V1_ENTRIES, LOCAL_V1_TEMPLATES } from "../engine/v1/v1Catalog";

const ENGINE_VERSION = TEMPLATE_SPEC_V2_ENGINE_VERSION;

type LiveTemplateSetting = {
  is_active: boolean;
  is_premium: boolean;
  category: string | null;
  display_order: number | null;
};

type VisibilityResponse = {
  hiddenIds?: string[];
  settings?: Record<string, LiveTemplateSetting>;
};

function mergeCatalogTemplates(
  v1Templates: TemplateItem[],
  remoteTemplates: TemplateItem[],
  settings: Record<string, LiveTemplateSetting>,
): TemplateItem[] {
  const remoteById = new Map<string, TemplateItem>();
  for (const r of remoteTemplates) {
    remoteById.set(r.id, r);
  }

  // Merge remote overrides onto static V1 templates while preserving local V1 assets/spec.
  const mergedV1: TemplateItem[] = v1Templates.map((tpl) => {
    const r = remoteById.get(tpl.id);
    if (!r) return tpl;
    return {
      ...tpl,
      title: r.title || tpl.title,
      subtitle: r.subtitle || tpl.subtitle,
      bpm: r.bpm || tpl.bpm,
      category:
        r.category && r.category.trim().length >= 2
          ? r.category.trim()
          : tpl.category,
      tag: r.tag || tpl.tag,
      keywords: r.keywords?.length ? r.keywords : tpl.keywords,
      duration: r.duration || tpl.duration,
      cutsCount: r.cutsCount || tpl.cutsCount,
      maxSlots: r.maxSlots || tpl.maxSlots,
      requiredMediaLabel: r.requiredMediaLabel || tpl.requiredMediaLabel,
      badgeColor: r.badgeColor || tpl.badgeColor,
      isPremium: Boolean(r.isPremium),
      displayOrder:
        typeof r.displayOrder === "number" ? r.displayOrder : tpl.displayOrder,
    };
  });

  // Keep V2 (and any non-hardcoded) backend templates intact while V1 stays hardcoded locally.
  const backendV2Templates = remoteTemplates.filter(
    (template) => !LOCAL_V1_TEMPLATES[template.id],
  );

  const topStatic = mergedV1.slice(0, 6);
  const restStatic = mergedV1.slice(6);
  const unpinnedNewV2 = backendV2Templates.filter(
    (item) => typeof item.displayOrder !== "number",
  );
  const pinnedV2 = backendV2Templates.filter(
    (item) => typeof item.displayOrder === "number",
  );

  // Follow web templateCatalog placement: unpinned backend V2 templates sit right after Top 6.
  const combined: TemplateItem[] = [
    ...topStatic,
    ...unpinnedNewV2,
    ...restStatic,
    ...pinnedV2,
  ];

  const activeEntries = combined
    .filter((tpl) => {
      const live = settings[tpl.id];
      return !live || live.is_active !== false;
    })
    .map((tpl, index) => {
      const live = settings[tpl.id];
      const nextCategory =
        live?.category && live.category.trim().length >= 2
          ? live.category.trim()
          : tpl.category;
      const nextIsPremium =
        typeof live?.is_premium === "boolean"
          ? live.is_premium
          : Boolean(tpl.isPremium);
      const order =
        typeof live?.display_order === "number"
          ? live.display_order
          : typeof tpl.displayOrder === "number"
            ? tpl.displayOrder
            : null;

      return {
        item: {
          ...tpl,
          category: nextCategory,
          isPremium: nextIsPremium,
        },
        order,
        index,
      };
    });

  const pinned = activeEntries
    .filter((entry) => entry.order !== null)
    .sort((a, b) => a.order! - b.order! || a.index - b.index);

  const result: TemplateItem[] = activeEntries
    .filter((entry) => entry.order === null)
    .map((entry) => entry.item);

  for (const entry of pinned) {
    const targetIdx = Math.max(
      0,
      Math.min(result.length, Math.round(entry.order!) - 1),
    );
    result.splice(targetIdx, 0, entry.item);
  }

  return result;
}

export async function getTemplates(
  section = "all",
): Promise<TemplateCatalogResponse> {
  const localTemplates = ALL_V1_ENTRIES.map(({ template }) => template).filter(
    (template) => {
      if (section === "featured") return template.isFeatured;
      if (section === "trending") return template.isTrending;
      return true;
    },
  );

  const [catalogResult, visibilityResult] = await Promise.allSettled([
    apiRequest<TemplateCatalogResponse>(
      `/api/templates?platform=mobile&engineVersion=${ENGINE_VERSION}&section=${section}`,
    ),
    apiRequest<VisibilityResponse>("/api/templates/visibility"),
  ]);

  const remoteTemplates =
    catalogResult.status === "fulfilled"
      ? catalogResult.value.templates
      : [];
  const settings =
    visibilityResult.status === "fulfilled" && visibilityResult.value.settings
      ? visibilityResult.value.settings
      : {};

  const templates = mergeCatalogTemplates(
    localTemplates,
    remoteTemplates,
    settings,
  );

  return {
    platform: "mobile",
    count: templates.length,
    templates,
  };
}

export async function getTemplateById(
  id: string,
): Promise<TemplateDetailResponse> {
  const local = LOCAL_V1_TEMPLATES[id];
  if (local) return local;

  const response = await apiRequest<TemplateDetailResponse>(
    `/api/templates/${encodeURIComponent(id)}?platform=mobile&engineVersion=${ENGINE_VERSION}`,
  );
  if (response.spec.schemaVersion !== 2) return response;

  const validation = validateTemplateSpecV2(
    response.spec,
    TEMPLATE_SPEC_V2_ENGINE_VERSION,
  );
  if (!validation.ok) {
    throw new Error(`Template "${id}" is not supported: ${validation.error}`);
  }
  return { ...response, spec: validation.spec };
}
