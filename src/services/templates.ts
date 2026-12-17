import { apiRequest } from "./api";
import type {
  TemplateCatalogResponse,
  TemplateDetailResponse,
} from "../types/template";
import {
  TEMPLATE_SPEC_V2_ENGINE_VERSION,
  validateTemplateSpecV2,
} from "../engine/templateSpecV2";

const ENGINE_VERSION = TEMPLATE_SPEC_V2_ENGINE_VERSION;

export async function getTemplates(section = "all") {
  return apiRequest<TemplateCatalogResponse>(
    `/api/templates?platform=mobile&engineVersion=${ENGINE_VERSION}&section=${section}`
  );
}

export async function getTemplateById(id: string) {
  const response = await apiRequest<TemplateDetailResponse>(
    `/api/templates/${encodeURIComponent(id)}?platform=mobile&engineVersion=${ENGINE_VERSION}`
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
