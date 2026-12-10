import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { NativeTabs } from "expo-router/native-tabs";
import { useEffect, useMemo, useState } from "react";
import {
  Animated,
  Keyboard,
  PanResponder,
  Platform,
  Pressable,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAppearance } from "@/lib/theme-preference";

export const unstable_settings = {
  initialRouteName: "home",
};

const TAB_WIDTH = 56;
const TAB_GAP = 4;
const TAB_STEP = TAB_WIDTH + TAB_GAP;

const TAB_META = {
  home: { active: "home", inactive: "home-outline", label: "Home" },
  chats: {
    active: "chatbubble",
    inactive: "chatbubble-outline",
    label: "Chats",
  },
  settings: {
    active: "settings",
    inactive: "settings-outline",
    label: "Settings",
  },
};

function DraggablePillTabBar({ state, navigation }) {
  const insets = useSafeAreaInsets();
  const { palette } = useAppearance();
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [pillX] = useState(() => new Animated.Value(state.index * TAB_STEP));

  useEffect(() => {
    Animated.spring(pillX, {
      toValue: state.index * TAB_STEP,
      useNativeDriver: true,
      damping: 20,
      stiffness: 240,
    }).start();
  }, [state.index, pillX]);

  useEffect(() => {
    const showSub = Keyboard.addListener("keyboardDidShow", () =>
      setKeyboardOpen(true),
    );
    const hideSub = Keyboard.addListener("keyboardDidHide", () =>
      setKeyboardOpen(false),
    );
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const panResponder = useMemo(() => {
    const maxIndex = state.routes.length - 1;
    const maxOffset = maxIndex * TAB_STEP;
    const dragStartX = state.index * TAB_STEP;

    return PanResponder.create({
      onMoveShouldSetPanResponder: (_, gesture) =>
        Math.abs(gesture.dx) > 6 &&
        Math.abs(gesture.dx) > Math.abs(gesture.dy),
      onPanResponderMove: (_, gesture) => {
        pillX.setValue(
          Math.min(maxOffset, Math.max(0, dragStartX + gesture.dx)),
        );
      },
      onPanResponderRelease: (_, gesture) => {
        const clampedX = Math.min(
          maxOffset,
          Math.max(0, dragStartX + gesture.dx),
        );
        const projected =
          clampedX + Math.max(-24, Math.min(24, gesture.vx * 40));
        const targetIndex = Math.max(
          0,
          Math.min(maxIndex, Math.round(projected / TAB_STEP)),
        );
        const targetX = targetIndex * TAB_STEP;

        Animated.spring(pillX, {
          toValue: targetX,
          useNativeDriver: true,
          damping: 20,
          stiffness: 240,
        }).start();

        if (targetIndex !== state.index) {
          navigation.navigate(state.routes[targetIndex].name);
        }
      },
    });
  }, [navigation, pillX, state.index, state.routes]);

  if (keyboardOpen) return null;

  return (
    <View
      pointerEvents="box-none"
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: Math.max(insets.bottom, 14),
        alignItems: "center",
      }}
    >
      <View
        {...panResponder.panHandlers}
        style={{
          padding: 6,
          backgroundColor: palette.tabBg,
          borderColor: palette.tabBorder,
          shadowColor: "#171819",
          shadowOffset: { width: 0, height: 10 },
          shadowOpacity: palette.mode === "light" ? 0.14 : 0.28,
          shadowRadius: 18,
          elevation: 10,
        }}
        className="flex-row items-center rounded-full border"
      >
        <View style={{ flexDirection: "row", gap: TAB_GAP }}>
          {/* Draggable active pill */}
          <Animated.View
            pointerEvents="none"
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              width: TAB_WIDTH,
              height: 40,
              borderRadius: 20,
              backgroundColor: palette.tabPill,
              transform: [{ translateX: pillX }],
            }}
          />

          {state.routes.map((route, index) => {
            const isFocused = state.index === index;
            const meta = TAB_META[route.name] || {
              active: "ellipse",
              inactive: "ellipse-outline",
              label: route.name,
            };

            const onPress = () => {
              const event = navigation.emit({
                type: "tabPress",
                target: route.key,
                canPreventDefault: true,
              });
              if (!isFocused && !event.defaultPrevented) {
                navigation.navigate(route.name);
              }
            };

            return (
              <Pressable
                key={route.key}
                onPress={onPress}
                accessibilityRole="button"
                accessibilityState={isFocused ? { selected: true } : {}}
                accessibilityLabel={meta.label}
                style={{ width: TAB_WIDTH, height: 40 }}
                className="items-center justify-center rounded-full active:opacity-80"
              >
                <Ionicons
                  name={isFocused ? meta.active : meta.inactive}
                  size={20}
                  color={isFocused ? palette.tabActiveInk : palette.tabInactiveInk}
                />
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

export default function TabsLayout() {
  const { palette } = useAppearance();
  const iosTint = palette.mode === "light" ? "#171819" : "#FFFFFF";

  if (Platform.OS === "ios") {
    return (
      <NativeTabs
        blurEffect={
          palette.mode === "light"
            ? "systemChromeMaterialLight"
            : "systemChromeMaterialDark"
        }
        tintColor={iosTint}
        iconColor={{ default: palette.tabInactiveInk, selected: iosTint }}
        labelStyle={{
          default: { color: palette.tabInactiveInk, fontSize: 11 },
          selected: { color: iosTint, fontSize: 11, fontWeight: "600" },
        }}
      >
        <NativeTabs.Trigger name="home">
          <NativeTabs.Trigger.Icon
            sf={{ default: "house", selected: "house.fill" }}
            md="home"
          />
          <NativeTabs.Trigger.Label>Home</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>

        <NativeTabs.Trigger name="chats">
          <NativeTabs.Trigger.Icon
            sf={{
              default: "bubble.left.and.bubble.right",
              selected: "bubble.left.and.bubble.right.fill",
            }}
            md="chat"
          />
          <NativeTabs.Trigger.Label>Chats</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>

        <NativeTabs.Trigger name="settings">
          <NativeTabs.Trigger.Icon
            sf={{ default: "gearshape", selected: "gearshape.fill" }}
            md="settings"
          />
          <NativeTabs.Trigger.Label>Settings</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
      </NativeTabs>
    );
  }

  return (
    <Tabs
      tabBar={(props) => <DraggablePillTabBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <Tabs.Screen name="home" options={{ title: "Home" }} />
      <Tabs.Screen name="chats" options={{ title: "Chats" }} />
      <Tabs.Screen name="settings" options={{ title: "Settings" }} />
    </Tabs>
  );
}
