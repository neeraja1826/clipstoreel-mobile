import React, { useEffect, useMemo, useRef } from "react";
import {
  Animated,
  Image,
  ImageBackground,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";

export type OutroStyle =
  | "none"
  | "classic"
  | "elegant-dark"
  | "aesthetic-pastel"
  | "modern-corporate"
  | "vibrant-gradient"
  | "glass"
  | "minimalist-light"
  | "split"
  | "bold"
  | "minimal"
  | "custom-color"
  | "gradient-preset";

type OutroData = {
  contactText: string;
  socialHandle: string;
  contactTextSize: number;
  socialTextSize: number;
  logoUri: string | null;
  bgUri: string | null;
  customBgColor: string;
  gradientIndex: number;
  logoScaleMultiplier: number;
  logoOffsetY: number;
  bgDimOpacity: number;
  transitionType: "cut" | "fade" | "slice" | "circle" | "slide";
  logoAnim: "spring" | "drop" | "spin" | "fade";
  textAnim: "slideUp" | "scale" | "fade";
  animSpeed: number;
};

type Props = {
  outroStyle: OutroStyle;
  outroData: OutroData;
  progress: number;
};

const GRADIENTS = [
  ["#FF9A9E", "#FECFEF"],
  ["#a18cd1", "#fbc2eb"],
  ["#84fab0", "#8fd3f4"],
  ["#ff0844", "#ffb199"],
  ["#13547a", "#80d0c7"],
] as const;

function interpolate(
  progress: Animated.Value,
  inputRange: number[],
  outputRange: number[],
) {
  return progress.interpolate({
    inputRange,
    outputRange,
    extrapolate: "clamp",
  });
}

export default function OutroPreview({
  outroStyle,
  outroData,
  progress,
}: Props) {
  const progressValue = useRef(new Animated.Value(progress)).current;

  useEffect(() => {
    progressValue.setValue(progress);
  }, [progress, progressValue]);

  const animation = useMemo(() => {
    const entrance = Math.min(
      1,
      Math.max(0, outroData.animSpeed / 150),
    );

    const end = Math.max(0.08, Math.min(0.5, entrance));

    const transitionOpacity =
      outroData.transitionType === "cut"
        ? progressValue.interpolate({
            inputRange: [0, 0.001],
            outputRange: [1, 1],
            extrapolate: "clamp",
          })
        : interpolate(
            progressValue,
            [0, end, 1],
            [0, 1, 1],
          );

    const transitionScale =
      outroData.transitionType === "circle"
        ? interpolate(progressValue, [0, end, 1], [0.2, 1, 1])
        : new Animated.Value(1);

    const transitionX =
      outroData.transitionType === "slide"
        ? interpolate(progressValue, [0, end, 1], [400, 0, 0])
        : new Animated.Value(0);

    const transitionY =
      outroData.transitionType === "slice"
        ? interpolate(progressValue, [0, end, 1], [-500, 0, 0])
        : new Animated.Value(0);

    const logoOpacity =
      outroData.logoAnim === "fade"
        ? interpolate(progressValue, [0, end, 1], [0, 1, 1])
        : new Animated.Value(1);

    const logoScale =
      outroData.logoAnim === "spring"
        ? interpolate(progressValue, [0, end, 1], [0.4, 1, 1])
        : new Animated.Value(1);

    const logoY =
      outroData.logoAnim === "drop"
        ? interpolate(progressValue, [0, end, 1], [-180, 0, 0])
        : new Animated.Value(0);

    const logoRotation = interpolate(
      progressValue,
      [0, end, 1],
      outroData.logoAnim === "spin"
        ? [-180, 0, 0]
        : [0, 0, 0],
    );

    const textOpacity =
      outroData.textAnim === "fade"
        ? interpolate(progressValue, [0, end, 1], [0, 1, 1])
        : new Animated.Value(1);

    const textY =
      outroData.textAnim === "slideUp"
        ? interpolate(progressValue, [0, end, 1], [70, 0, 0])
        : new Animated.Value(0);

    const textScale =
      outroData.textAnim === "scale"
        ? interpolate(progressValue, [0, end, 1], [0.6, 1, 1])
        : new Animated.Value(1);

    return {
      transitionOpacity,
      transitionScale,
      transitionX,
      transitionY,
      logoOpacity,
      logoScale,
      logoY,
      logoRotation,
      textOpacity,
      textY,
      textScale,
    };
  }, [progressValue, outroData]);

  if (outroStyle === "none") return null;

  const isLightTheme =
    outroStyle === "aesthetic-pastel" ||
    outroStyle === "minimalist-light" ||
    outroStyle === "minimal";

  const logo = outroData.logoUri ? (
    <Image
      source={{ uri: outroData.logoUri }}
      resizeMode="contain"
      style={styles.logo}
    />
  ) : (
    <View
      style={[
        styles.logoPlaceholder,
        isLightTheme && styles.logoPlaceholderLight,
      ]}
    >
      <Text
        style={[
          styles.logoPlaceholderText,
          isLightTheme && styles.darkText,
        ]}
      >
        YOUR BRAND
      </Text>
    </View>
  );

  const content = (
    <View style={[styles.content, outroStyle === "glass" && styles.glassInnerCard]}>
      <Animated.View
        style={{
          opacity: animation.logoOpacity,
          transform: [
            { translateY: animation.logoY },
            { scale: animation.logoScale },
            {
              rotate: animation.logoRotation.interpolate({
                inputRange: [-180, 0],
                outputRange: ["-180deg", "0deg"],
              }),
            },
            { scale: outroData.logoScaleMultiplier },
            { translateY: outroData.logoOffsetY },
          ],
        }}
      >
        {logo}
      </Animated.View>

      <Animated.View
        style={{
          alignItems: "center",
          opacity: animation.textOpacity,
          transform: [
            { translateY: animation.textY },
            { scale: animation.textScale },
          ],
        }}
      >
        {outroData.contactText.trim() ? (
          <Text
            style={[
              styles.contact,
              isLightTheme && styles.darkText,
              {
                fontSize: outroData.contactTextSize,
                lineHeight: Math.round(outroData.contactTextSize * 1.35),
              },
            ]}
          >
            {outroData.contactText}
          </Text>
        ) : null}

        {outroData.socialHandle.trim() ? (
          <Text
            style={[
              styles.social,
              isLightTheme && styles.darkAccentText,
              { fontSize: outroData.socialTextSize },
            ]}
          >
            {outroData.socialHandle}
          </Text>
        ) : null}
      </Animated.View>
    </View>
  );

  let background;

  if (outroStyle === "gradient-preset") {
    const colors =
      GRADIENTS[outroData.gradientIndex] ?? GRADIENTS[0];

    background = (
      <LinearGradient
        colors={[...colors]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.container}
      >
        {content}
      </LinearGradient>
    );
  } else if (outroStyle === "custom-color") {
    const validColor = /^#[0-9A-Fa-f]{6}$/.test(
      outroData.customBgColor,
    );

    background = (
      <View
        style={[
          styles.container,
          {
            backgroundColor: validColor
              ? outroData.customBgColor
              : "#4f46e5",
          },
        ]}
      >
        {content}
      </View>
    );
  } else if (outroStyle === "elegant-dark") {
    background = (
      <LinearGradient
        colors={["#09090b", "#18181b", "#27272a"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.container}
      >
        <View style={styles.elegantFrame} pointerEvents="none" />
        {content}
      </LinearGradient>
    );
  } else if (outroStyle === "modern-corporate") {
    background = (
      <LinearGradient
        colors={["#0f172a", "#1e293b", "#1e3a8a"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.container}
      >
        {content}
      </LinearGradient>
    );
  } else if (outroStyle === "vibrant-gradient") {
    background = (
      <LinearGradient
        colors={["#e11d48", "#7c3aed", "#4f46e5"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.container}
      >
        {content}
      </LinearGradient>
    );
  } else if (outroStyle === "bold") {
    background = (
      <LinearGradient
        colors={["#09090b", "#7f1d1d", "#991b1b"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.container}
      >
        {content}
      </LinearGradient>
    );
  } else if (outroStyle === "aesthetic-pastel") {
    background = (
      <LinearGradient
        colors={["#fdf2f8", "#faf5ff", "#eef2ff"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.container}
      >
        {content}
      </LinearGradient>
    );
  } else if (outroStyle === "minimalist-light") {
    background = (
      <View style={[styles.container, styles.minimalistLightBackground]}>
        <View style={styles.lightInnerFrame} pointerEvents="none" />
        {content}
      </View>
    );
  } else if (outroStyle === "split") {
    background = (
      <View style={[styles.container, { backgroundColor: "#09090b" }]}>
        <View style={styles.splitTopHalf} pointerEvents="none" />
        {content}
      </View>
    );
  } else if (outroStyle === "classic" || outroStyle === "glass") {
    background = (
      <ImageBackground
        source={
          outroData.bgUri
            ? { uri: outroData.bgUri }
            : undefined
        }
        style={styles.container}
        imageStyle={styles.backgroundImage}
      >
        {!outroData.bgUri && outroStyle === "glass" && (
          <LinearGradient
            colors={["#312e81", "#1e1b4b", "#0f172a"]}
            style={StyleSheet.absoluteFill}
          />
        )}
        <View
          style={[
            StyleSheet.absoluteFill,
            {
              backgroundColor:
                outroStyle === "glass"
                  ? "rgba(15, 23, 42, 0.55)"
                  : "rgba(0, 0, 0, 1)",
              opacity: outroData.bgUri
                ? outroData.bgDimOpacity
                : outroStyle === "glass"
                  ? 0.45
                  : 1,
            },
          ]}
        />
        {content}
      </ImageBackground>
    );
  } else {
    background = (
      <View style={[styles.container, styles.lightBackground]}>
        {content}
      </View>
    );
  }

  return (
    <Animated.View
      style={[
        StyleSheet.absoluteFill,
        {
          opacity: animation.transitionOpacity,
          transform: [
            { scale: animation.transitionScale },
            { translateX: animation.transitionX },
            { translateY: animation.transitionY },
          ],
        },
      ]}
    >
      {background}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
    height: "100%",
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#080808",
  },
  backgroundImage: {
    resizeMode: "cover",
  },
  content: {
    flex: 1,
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 28,
  },
  logo: {
    width: "70%",
    height: 180,
    marginBottom: 30,
  },
  logoPlaceholder: {
    width: 150,
    height: 90,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.6)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 30,
  },
  logoPlaceholderLight: {
    borderColor: "rgba(24,24,27,0.28)",
  },
  logoPlaceholderText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "800",
    letterSpacing: 2,
  },
  darkText: {
    color: "#18181b",
  },
  darkAccentText: {
    color: "#4338ca",
  },
  contact: {
    color: "#FFFFFF",
    textAlign: "center",
    lineHeight: 22,
    marginTop: 12,
  },
  social: {
    color: "#FFFFFF",
    textAlign: "center",
    fontWeight: "700",
    marginTop: 18,
  },
  lightBackground: {
    backgroundColor: "#F4F1EC",
  },
  minimalistLightBackground: {
    backgroundColor: "#f8fafc",
  },
  lightInnerFrame: {
    position: "absolute",
    top: 22,
    bottom: 22,
    left: 22,
    right: 22,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  elegantFrame: {
    position: "absolute",
    top: 20,
    bottom: 20,
    left: 20,
    right: 20,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(251, 191, 36, 0.3)",
  },
  splitTopHalf: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: "46%",
    backgroundColor: "#1e1b4b",
    borderBottomLeftRadius: 40,
    borderBottomRightRadius: 40,
  },
  glassInnerCard: {
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    margin: 22,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.22)",
  },
});
