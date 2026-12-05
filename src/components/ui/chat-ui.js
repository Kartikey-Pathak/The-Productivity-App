import { Ionicons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import { GlassView, isLiquidGlassAvailable } from "expo-glass-effect";
import { LinearGradient } from "expo-linear-gradient";
import { SymbolView } from "expo-symbols";
import { useMemo } from "react";
import {
  Animated,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

function GlassSurface({ radius = 999 }) {
  if (Platform.OS === "ios" && isLiquidGlassAvailable()) {
    return (
      <GlassView
        glassEffectStyle="regular"
        colorScheme="dark"
        style={{ position: "absolute", inset: 0, borderRadius: radius }}
        pointerEvents="none"
      />
    );
  }

  return (
    <View
      style={{
        position: "absolute",
        inset: 0,
        borderRadius: radius,
        overflow: "hidden",
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.16)",
        backgroundColor: "rgba(255, 255, 255, 0.08)",
      }}
      pointerEvents="none"
    >
      <BlurView
        intensity={34}
        tint="dark"
        experimentalBlurMethod="dimezisBlurView"
        style={{ flex: 1 }}
      />
    </View>
  );
}

export function GlassCircleButton({
  onPress,
  accessibilityLabel,
  iosSymbol,
  androidIcon,
  size = 42,
  iconSize = 18,
  disabled = false,
}) {
  const radius = size / 2;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityLabel={accessibilityLabel}
      hitSlop={8}
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
      }}
      className="active:opacity-75 disabled:opacity-50"
    >
      <GlassSurface radius={radius} />
      {Platform.OS === "ios" && isLiquidGlassAvailable() && iosSymbol ? (
        <SymbolView
          name={iosSymbol}
          size={iconSize}
          weight="medium"
          tintColor="#ffffff"
        />
      ) : (
        <Ionicons name={androidIcon} size={iconSize + 2} color="#ffffff" />
      )}
    </Pressable>
  );
}

export function GlassPill({ children, style }) {
  return (
    <View
      style={[
        { borderRadius: 999, overflow: "hidden", position: "relative" },
        style,
      ]}
    >
      <GlassSurface radius={999} />
      {children}
    </View>
  );
}

export function MicGradientButton({ onPress, active = false, size = 48 }) {
  const radius = size / 2;

  return (
    <Pressable
      onPress={onPress}
      accessibilityLabel={active ? "Stop voice chat" : "Start voice chat"}
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        overflow: "hidden",
      }}
      className="border border-white/25 active:opacity-80"
    >
      <LinearGradient
        colors={active ? ["#ef4444", "#dc2626"] : ["#7c3aed", "#3b82f6", "#38bdf8"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ flex: 1, alignItems: "center", justifyContent: "center" }}
      >
        {Platform.OS === "ios" && isLiquidGlassAvailable() ? (
          <GlassView
            glassEffectStyle="clear"
            colorScheme="dark"
            style={{
              position: "absolute",
              inset: 0,
              borderRadius: radius,
              alignItems: "center",
              justifyContent: "center",
            }}
            pointerEvents="none"
          />
        ) : null}

        {Platform.OS === "ios" && isLiquidGlassAvailable() ? (
          <SymbolView
            name={active ? "stop.fill" : "mic.fill"}
            size={Math.round(size * 0.38)}
            tintColor="#ffffff"
          />
        ) : (
          <Ionicons
            name={active ? "stop" : "mic"}
            size={Math.round(size * 0.42)}
            color="#ffffff"
          />
        )}
      </LinearGradient>
    </Pressable>
  );
}

export function ChatHistoryModal({
  visible,
  modalX,
  screenWidth,
  onSnapOpen,
  onClose,
  chats,
  activeChatId,
  onSelectChat,
  onNewChat,
  onDeleteChat,
}) {
  // Swipe left anywhere inside the modal to close it back to the left edge
  const closePan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gesture) =>
          gesture.dx < -12 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.2,
        onPanResponderMove: (_, gesture) => {
          const next = Math.min(0, Math.max(-screenWidth, gesture.dx));
          modalX.setValue(next);
        },
        onPanResponderRelease: (_, gesture) => {
          if (-gesture.dx > screenWidth * 0.25 || gesture.vx < -0.35) {
            onClose();
          } else {
            onSnapOpen();
          }
        },
      }),
    [screenWidth, modalX, onClose, onSnapOpen],
  );

  const backdropOpacity = modalX.interpolate({
    inputRange: [-screenWidth, 0],
    outputRange: [0, 1],
    extrapolate: "clamp",
  });

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      animationType="none"
      onRequestClose={onClose}
    >
      <View className="flex-1">
        <Animated.View
          style={{
            position: "absolute",
            inset: 0,
            backgroundColor: "#000000",
            opacity: backdropOpacity,
          }}
        />

        <Animated.View
          {...closePan.panHandlers}
          style={{
            flex: 1,
            backgroundColor: "#000000",
            transform: [{ translateX: modalX }],
          }}
        >
          <SafeAreaView className="flex-1 px-5 pb-6 pt-3">
            <View className="mb-6 flex-row items-center justify-between">
              <Text className="text-2xl font-bold text-white">Your Chats</Text>
              <View className="flex-row items-center gap-2.5">
                <GlassCircleButton
                  onPress={() => {
                    onNewChat();
                    onClose();
                  }}
                  accessibilityLabel="New Chat"
                  iosSymbol="plus"
                  androidIcon="add"
                  size={44}
                  iconSize={18}
                />
                <GlassCircleButton
                  onPress={onClose}
                  accessibilityLabel="Close Chats"
                  iosSymbol="xmark"
                  androidIcon="close"
                  size={44}
                  iconSize={18}
                />
              </View>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {chats.length === 0 ? (
                <Text className="mt-12 text-center text-base text-white/50">
                  No saved conversations yet.
                </Text>
              ) : (
                chats.map((chat) => {
                  const isSelected = chat._id === activeChatId;
                  return (
                    <Pressable
                      key={chat._id}
                      onPress={() => {
                        onSelectChat(chat);
                        onClose();
                      }}
                      className={`mb-3 flex-row items-center justify-between rounded-2xl border px-4 py-3.5 ${
                        isSelected
                          ? "border-blue-400/50 bg-blue-500/15"
                          : "border-white/10 bg-white/5"
                      }`}
                    >
                      <View className="mr-3 flex-1">
                        <Text
                          numberOfLines={1}
                          className="text-base font-medium text-white"
                        >
                          {chat.title || "New Chat"}
                        </Text>
                        <Text className="mt-0.5 text-xs text-white/45">
                          {chat.messages?.length || 0} messages
                        </Text>
                      </View>
                      <Pressable
                        onPress={() => onDeleteChat(chat._id)}
                        accessibilityLabel="Delete Chat"
                        hitSlop={8}
                      >
                        <Ionicons
                          name="trash-outline"
                          size={18}
                          color="rgba(248, 113, 113, 0.85)"
                        />
                      </Pressable>
                    </Pressable>
                  );
                })
              )}
            </ScrollView>
          </SafeAreaView>
        </Animated.View>
      </View>
    </Modal>
  );
}
