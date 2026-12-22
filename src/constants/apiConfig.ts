export function getApiBaseUrl(): string {
  const configured = process.env.EXPO_PUBLIC_API_BASE_URL?.trim();
  if (!configured) {
    throw new Error(
      "EXPO_PUBLIC_API_BASE_URL is missing. Set the production API URL in app environment configuration.",
    );
  }

  return configured.replace(/\/+$/, "").replace(/\/api$/i, "");
}
