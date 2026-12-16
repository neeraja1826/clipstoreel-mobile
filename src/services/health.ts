import { apiRequest } from "./api";

export async function checkBackendHealth() {
  return apiRequest("/api/health");
}
