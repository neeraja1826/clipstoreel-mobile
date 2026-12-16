import { useCallback, useEffect, useRef } from "react";
import { AppState } from "react-native";
import { useFocusEffect } from "expo-router";

const AUTO_REFRESH_INTERVAL_MS = 60_000;

export function useFocusedAutoRefresh(refresh: () => void | Promise<void>) {
  const refreshRef = useRef(refresh);

  useEffect(() => {
    refreshRef.current = refresh;
  }, [refresh]);

  useFocusEffect(
    useCallback(() => {
      let focused = true;
      let refreshing = false;

      const runRefresh = () => {
        const appState = AppState.currentState;
        if (
          !focused ||
          refreshing ||
          appState === "background" ||
          appState === "inactive"
        ) {
          return;
        }

        refreshing = true;
        Promise.resolve().then(() => refreshRef.current()).then(
          () => {
            refreshing = false;
          },
          (error: unknown) => {
            refreshing = false;
            console.warn("Automatic data refresh failed.", error);
          },
        );
      };

      runRefresh();
      const interval = setInterval(runRefresh, AUTO_REFRESH_INTERVAL_MS);
      const appStateSubscription = AppState.addEventListener(
        "change",
        (nextState) => {
          if (nextState === "active") runRefresh();
        },
      );

      return () => {
        focused = false;
        clearInterval(interval);
        appStateSubscription.remove();
      };
    }, []),
  );
}
