import { apiRequest } from "./api";
import type {
  TemplateCatalogResponse,
  TemplateDetailResponse,
} from "../types/template";

const ENGINE_VERSION = 1;

export async function getTemplates(section = "all") {
  return apiRequest<TemplateCatalogResponse>(
    `/api/templates?platform=mobile&engineVersion=${ENGINE_VERSION}&section=${section}`
  );
}

export async function getTemplateById(id: string) {
  return apiRequest<TemplateDetailResponse>(
    `/api/templates/${encodeURIComponent(id)}?platform=mobile&engineVersion=${ENGINE_VERSION}`
  );
}
