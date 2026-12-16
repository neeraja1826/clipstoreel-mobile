
import { apiRequest } from "./api";

export interface HomeSpotlight {
  id: number;
  enabled: boolean;
  slug: string;
  badge_text: string;
  title: string;
  subtitle: string;
  primary_color: string;
  secondary_color: string;
  ambient_intensity: string;
  template_ids: string[];
  cycle_seconds: number;
  redirect_mode: string;
  redirect_category: string | null;
  updated_at: string;
}

export interface HomeCategory {
  id: string;
  label: string;
  target_category: string;
  thumbnail_url: string;
  accent_color: string;
  display_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface HomeConfig {
  spotlight: HomeSpotlight;
  categories: HomeCategory[];
}

export const getHomeConfig = () =>
  apiRequest<HomeConfig>("/api/home-config");
