import React from "react";
import { Platform, StyleSheet, View } from "react-native";
import { Tabs } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Crown, Flame, FolderOpen, Home, LayoutGrid } from "lucide-react-native";
import { useAuth } from "../../context/AuthContext";
import { APP_THEME } from "../../constants/appTheme";

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const { profile } = useAuth();
  const isPro = Boolean(
    profile && profile.plan_tier && profile.plan_tier !== "basic",
  );
  const bottomPad = Math.max(insets.bottom, Platform.OS === "ios" ? 16 : 8);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: APP_THEME.colors.activeRose,
        tabBarInactiveTintColor: APP_THEME.colors.inactive,
        tabBarStyle: {
          height: APP_THEME.tabBar.height + bottomPad,
          paddingTop: APP_THEME.tabBar.paddingTop,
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
