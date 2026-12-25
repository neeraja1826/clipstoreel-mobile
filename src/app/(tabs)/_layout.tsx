import React, { useRef } from "react";
import { Animated, Platform, Pressable, StyleSheet, View } from "react-native";
import { Tabs } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Crown, Flame, FolderOpen, Home, LayoutGrid } from "lucide-react-native";
import { useAuth } from "../../context/AuthContext";
import { APP_THEME } from "../../constants/appTheme";

function PremiumTabButton(props: any) {
  const scale = useRef(new Animated.Value(1)).current;
  const { onPressIn, onPressOut, style, children, ...rest } = props;
  return (
    <Pressable
      {...rest}
      onPressIn={(e) => {
        Animated.spring(scale, {
          toValue: 0.9,
          useNativeDriver: true,
          speed: 50,
          bounciness: 6,
        }).start();
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        Animated.spring(scale, {
          toValue: 1,
          useNativeDriver: true,
          speed: 35,
          bounciness: 10,
        }).start();
        onPressOut?.(e);
      }}
      style={style}
    >
      <Animated.View style={{ flex: 1, alignItems: "center", justifyContent: "center", transform: [{ scale }] }}>
        {children}
      </Animated.View>
    </Pressable>
  );
}

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const { profile } = useAuth();
  const isPro = Boolean(
    profile && profile.plan_tier && profile.plan_tier !== "basic",
  );
  const bottomPad = Math.max(insets.bottom, Platform.OS === "ios" ? 10 : 4);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: APP_THEME.colors.activeRose,
        tabBarInactiveTintColor: APP_THEME.colors.inactive,
        tabBarButton: (props) => <PremiumTabButton {...props} />,
        tabBarItemStyle: {
          marginTop: -6,
        },
        tabBarLabelStyle: {
          marginTop: 4,
        },
        tabBarStyle: {
          height: Math.max(50, APP_THEME.tabBar.height - 10) + bottomPad,

          // height: Math.max(44, APP_THEME.tabBar.height - 16) + bottomPad,
          paddingTop: 2,
          paddingBottom: bottomPad,
          backgroundColor: APP_THEME.colors.tabBackground,
          borderTopWidth: 1,
          borderTopColor: APP_THEME.colors.tabBorder,
          shadowColor: "#000000",
          shadowOpacity: 0.06,
          shadowRadius: 14,
          shadowOffset: { width: 0, height: -4 },
          elevation: 12,
        },
        tabBarLabelStyle: {
          fontSize: APP_THEME.tabBar.labelSize,
          fontWeight: APP_THEME.tabBar.labelWeight,
          marginTop: 2,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          tabBarIcon: ({ focused, color }) => (
            <View style={[styles.iconPill, focused && styles.rosePill]}>
              <Home size={18} color={color} strokeWidth={focused ? 2.4 : 2} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="templates"
        options={{
          title: "Trends",
          tabBarIcon: ({ focused, color }) => (
            <View style={[styles.iconPill, focused && styles.rosePill]}>
              <Flame
                size={18}
                color={color}
                strokeWidth={focused ? 2.4 : 2}
              />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="categories"
        options={{
          title: "Categories",
          tabBarActiveTintColor: APP_THEME.colors.activePurple,
          tabBarIcon: ({ focused }) => (
            <View style={[styles.iconPill, focused && styles.violetPill]}>
              <LayoutGrid
                size={18}
                color={focused ? APP_THEME.colors.activePurple : APP_THEME.colors.inactive}
                strokeWidth={focused ? 2.4 : 2}
              />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="drafts"
        options={{
          title: "Drafts",
          tabBarIcon: ({ focused, color }) => (
            <View style={[styles.iconPill, focused && styles.rosePill]}>
              <FolderOpen
                size={18}
                color={color}
                strokeWidth={focused ? 2.4 : 2}
              />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="pricing"
        options={{
          title: isPro ? "Top Up" : "Pro",
          tabBarActiveTintColor: APP_THEME.colors.activeAmber,
          tabBarIcon: ({ focused }) => (
            <View style={[styles.iconPill, focused && styles.amberPill]}>
              <Crown
                size={18}
                color={focused ? APP_THEME.colors.activeAmber : APP_THEME.colors.inactive}
                strokeWidth={focused ? 2.4 : 2}
              />
            </View>
          ),
        }}
      />

      {/* Hidden tab routes kept reachable via router.push */}
      <Tabs.Screen
        name="featured"
        options={{
          href: null,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          href: null,
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  iconPill: {
    width: APP_THEME.tabBar.iconPillWidth,
    height: APP_THEME.tabBar.iconPillHeight,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
  },
  rosePill: {
    backgroundColor: "#fff1f2",
  },
  violetPill: {
    backgroundColor: "#f5f3ff",
  },
  amberPill: {
    backgroundColor: "#fffbeb",
  },
});
