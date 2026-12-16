import { supabase } from "./supabase";
import { reportApiFailure, showAppErrorAlert } from "./appStatus";
import { getApiBaseUrl } from "../constants/apiConfig";

export class ApiError extends Error {
  status: number;
  code?: string;
  data?: Record<string, unknown>;

  constructor(
    message: string,
    status: number,
    code?: string,
    data?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.data = data;
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  let apiBaseUrl: string;
  try {
    apiBaseUrl = getApiBaseUrl();
  } catch (err) {
    showAppErrorAlert(
      "Something Went Wrong",
      "App configuration is incomplete (missing server URL).",
      err instanceof Error ? err.message : undefined,
    );
    throw err;
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 20000);
  const callerSignal = options.signal;
  const onCallerAbort = () => controller.abort();
  if (callerSignal) {
    if (callerSignal.aborted) {
      controller.abort();
    } else {
      callerSignal.addEventListener("abort", onCallerAbort);
    }
  }

  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}${path}`, {
      ...options,
      signal: controller.signal,
      headers: {
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...options.headers,
        ...(session?.access_token
          ? { Authorization: `Bearer ${session.access_token}` }
          : {}),
      },
    });
  } catch (err) {
    if (!callerSignal?.aborted) {
      void reportApiFailure(err);
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
    callerSignal?.removeEventListener("abort", onCallerAbort);
  }

  if (!response.ok) {
    const raw = await response.text();
    let parsed: Record<string, unknown> | undefined;
    try {
      parsed = raw ? (JSON.parse(raw) as Record<string, unknown>) : undefined;
    } catch {
      parsed = undefined;
    }
    const message =
      (parsed && typeof parsed.error === "string" && parsed.error) ||
      raw ||
      `API error ${response.status}`;
    const code =
      parsed && typeof parsed.code === "string" ? parsed.code : undefined;
    if (response.status >= 500) {
      void reportApiFailure(undefined, response.status, message);
    }
    throw new ApiError(message, response.status, code, parsed);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json();
}
