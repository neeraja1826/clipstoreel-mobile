import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
} from "react";
import {
  Platform,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from "react-native-reanimated";

interface ScrollRevealContextValue {
  subscribe: (fn: () => void) => () => void;
}

const ScrollRevealContext = createContext<ScrollRevealContextValue | null>(null);

export const ScrollRevealProvider = ScrollRevealContext.Provider;

export function useScrollRevealController(
  externalOnScroll?: (e: NativeSyntheticEvent<NativeScrollEvent>) => void,
) {
  const subscribersRef = useRef(new Set<() => void>());
  const lastNotifyRef = useRef(0);

  const subscribe = useCallback((fn: () => void) => {
    subscribersRef.current.add(fn);
    return () => {
      subscribersRef.current.delete(fn);
    };
  }, []);

  const notifyAll = useCallback((immediate = false) => {
    const now = Date.now();
    if (!immediate && now - lastNotifyRef.current < 48) return;
    lastNotifyRef.current = now;
    subscribersRef.current.forEach((fn) => fn());
  }, []);

  const onScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      externalOnScroll?.(e);
      notifyAll(false);
    },
    [externalOnScroll, notifyAll],
  );

  const onScrollEndDrag = useCallback(() => {
    notifyAll(true);
  }, [notifyAll]);

  const onMomentumScrollEnd = useCallback(() => {
    notifyAll(true);
  }, [notifyAll]);

  const contextValue = useMemo<ScrollRevealContextValue>(
    () => ({ subscribe }),
    [subscribe],
  );

  return {
    contextValue,
    scrollProps: {
      onScroll,
      onScrollEndDrag,
      onMomentumScrollEnd,
      scrollEventThrottle: 32,
    },
  };
}

interface ScrollRevealProps {
  children: React.ReactNode;
  delay?: number;
  distance?: number;
  initialScale?: number;
  threshold?: number;
  style?: StyleProp<ViewStyle>;
}

export const ScrollReveal: React.FC<ScrollRevealProps> = ({
  children,
  delay = 0,
  distance = 20,
  initialScale = 0.88,
  threshold = 28,
  style,
}) => {
  const ctx = useContext(ScrollRevealContext);
  const { height: windowHeight } = useWindowDimensions();
  const viewRef = useRef<React.ComponentRef<typeof View> | null>(null);
  const revealedRef = useRef(false);
  const unsubRef = useRef<(() => void) | null>(null);

  const opacity = useSharedValue(0);
  const translateY = useSharedValue(distance);
  const scale = useSharedValue(initialScale);

  const revealNow = useCallback(() => {
    if (revealedRef.current) return;
    revealedRef.current = true;
    unsubRef.current?.();
    unsubRef.current = null;

    opacity.value = withDelay(
      delay,
      withTiming(1, { duration: 340, easing: Easing.out(Easing.cubic) }),
    );
    translateY.value = withDelay(
      delay,
      withTiming(0, { duration: 360, easing: Easing.out(Easing.cubic) }),
    );
    scale.value = withDelay(
      delay,
      withSpring(1, { damping: 14, stiffness: 200, mass: 0.78 }),
    );
  }, [delay, opacity, scale, translateY]);

  const checkVisibility = useCallback(() => {
    if (revealedRef.current) return;
    if (!ctx) {
      revealNow();
      return;
    }

    const node = viewRef.current;
    if (!node || typeof node.measureInWindow !== "function") {
      revealNow();
      return;
    }

    node.measureInWindow((_x, y, width, height) => {
      if (revealedRef.current) return;
      if (width <= 0 && height <= 0) return;

      const visibleLimit =
        (windowHeight > 0 ? windowHeight : 800) -
        (Platform.OS === "web" ? 16 : threshold);
      if (y < visibleLimit) {
        revealNow();
      }
    });
  }, [ctx, revealNow, threshold, windowHeight]);

  useEffect(() => {
    if (!ctx) {
      const id = requestAnimationFrame(revealNow);
      return () => cancelAnimationFrame(id);
    }

    unsubRef.current = ctx.subscribe(checkVisibility);
    const rafId = requestAnimationFrame(checkVisibility);
    const fallbackTimer = setTimeout(() => {
      if (revealedRef.current) return;
      const node = viewRef.current;
      if (!node || typeof node.measureInWindow !== "function") {
        revealNow();
        return;
      }
      node.measureInWindow((_x, _y, width, height) => {
        if (width <= 0 && height <= 0) {
          revealNow();
        }
      });
    }, 650);

    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(fallbackTimer);
      unsubRef.current?.();
      unsubRef.current = null;
    };
  }, [checkVisibility, ctx, revealNow]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }, { scale: scale.value }],
  }));

  return (
    <View
      ref={viewRef}
      collapsable={false}
      onLayout={checkVisibility}
      style={style}
    >
      <Animated.View style={animatedStyle}>{children}</Animated.View>
    </View>
  );
};
