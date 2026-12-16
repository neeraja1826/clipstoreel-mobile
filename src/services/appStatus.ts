export type AppStatusKind = "offline" | "error";

export interface AppStatusAlert {
  id: number;
  kind: AppStatusKind;
  title: string;
  message: string;
  detail?: string;
}

type StatusListener = (alert: AppStatusAlert | null) => void;
type ConnectivityListener = () => void;

let currentAlert: AppStatusAlert | null = null;
let nextAlertId = 1;
let lastDismissedAt: Record<AppStatusKind, number> = {
  offline: 0,
  error: 0,
};
let lastKnownOnline: boolean | null = null;
let inFlightCheck: Promise<boolean> | null = null;

const statusListeners = new Set<StatusListener>();
const connectivityListeners = new Set<ConnectivityListener>();

const DISMISS_COOLDOWN_MS = 4500;
const CONNECTIVITY_PROBE_URL = "https://clients3.google.com/generate_204";

function notifyStatusListeners() {
  statusListeners.forEach((listener) => listener(currentAlert));
}

export function subscribeAppStatus(listener: StatusListener): () => void {
  statusListeners.add(listener);
  listener(currentAlert);
  return () => {
    statusListeners.delete(listener);
  };
}

export function subscribeConnectivityRestored(
  listener: ConnectivityListener,
): () => void {
  connectivityListeners.add(listener);
  return () => {
    connectivityListeners.delete(listener);
  };
}

export function notifyConnectivityRestored() {
  connectivityListeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // ignore listener errors
    }
  });
}

function showAlert(
  kind: AppStatusKind,
  title: string,
  message: string,
  detail?: string,
  force = false,
) {
  if (!force) {
    if (currentAlert?.kind === kind) return;
    if (Date.now() - lastDismissedAt[kind] < DISMISS_COOLDOWN_MS) return;
  }

  currentAlert = {
    id: nextAlertId++,
    kind,
    title,
    message,
    detail,
  };
  notifyStatusListeners();
}

export function showOfflineAlert(message?: string, force = false) {
  showAlert(
    "offline",
    "No Internet Connection",
    message ||
      "You are not connected to the internet. Please check your Wi-Fi or mobile data and try again.",
    undefined,
    force,
  );
}

export function showAppErrorAlert(
  title = "Something Went Wrong",
  message = "An unexpected error occurred. Please try again in a moment.",
  detail?: string,
  force = false,
) {
  showAlert("error", title, message, detail, force);
}

export function dismissAppStatusAlert() {
  if (!currentAlert) return;
  lastDismissedAt[currentAlert.kind] = Date.now();
  currentAlert = null;
  notifyStatusListeners();
}

export function isLikelyNetworkError(err: unknown): boolean {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return true;
  }
  if (!err) return false;
  if (err instanceof TypeError) return true;
  const name = err instanceof Error ? err.name : "";
  const msg = err instanceof Error ? err.message : String(err);
  if (name === "AbortError") return true;
  return /network request failed|failed to fetch|network error|internet|timed out|timeout|aborted|load failed|unable to resolve host|econnrefused|enotfound|enetunreach|socket/i.test(
    msg,
  );
}

export async function checkInternetConnection(): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    lastKnownOnline = false;
    return false;
  }

  if (inFlightCheck) {
    return inFlightCheck;
  }

  inFlightCheck = (async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    try {
      const response = await fetch(CONNECTIVITY_PROBE_URL, {
        method: "HEAD",
        cache: "no-store",
        signal: controller.signal,
      });
      const online = response.status > 0;
      const wasOffline = lastKnownOnline === false;
      lastKnownOnline = online;
      if (online && currentAlert?.kind === "offline") {
        currentAlert = null;
        notifyStatusListeners();
        notifyConnectivityRestored();
      } else if (online && wasOffline) {
        notifyConnectivityRestored();
      }
      return online;
    } catch {
      lastKnownOnline = false;
      return false;
    } finally {
      clearTimeout(timer);
      inFlightCheck = null;
    }
  })();

  return inFlightCheck;
}

export async function retryAppStatusCheck(): Promise<boolean> {
  const previousKind = currentAlert?.kind;
  const online = await checkInternetConnection();
  if (!online) {
    showOfflineAlert(undefined, true);
    return false;
  }

  if (previousKind) {
    currentAlert = null;
    notifyStatusListeners();
  }
  notifyConnectivityRestored();
  return true;
}

export async function reportApiFailure(
  err: unknown,
  httpStatus?: number,
  detailMessage?: string,
) {
  if (httpStatus && httpStatus >= 500) {
    showAppErrorAlert(
      "Something Went Wrong",
      "We ran into a temporary server issue. Please try again in a moment.",
      detailMessage,
    );
    return;
  }

  if (isLikelyNetworkError(err)) {
    const online = await checkInternetConnection();
    if (!online) {
      showOfflineAlert();
    } else {
      showAppErrorAlert(
        "Something Went Wrong",
        "Unable to connect to ClipstoReel right now. Please try again.",
        err instanceof Error ? err.message : undefined,
      );
    }
  }
}
