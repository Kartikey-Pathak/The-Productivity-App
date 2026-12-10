import { Ionicons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import { GlassView, isLiquidGlassAvailable } from "expo-glass-effect";
import { LinearGradient } from "expo-linear-gradient";
import { SymbolView } from "expo-symbols";
import { useRef, useState } from "react";
import {
  Animated,
  Modal,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  GestureDetector,
  GestureHandlerRootView,
  ScrollView,
  usePanGesture,
} from "react-native-gesture-handler";
import { SafeAreaView } from "react-native-safe-area-context";

import LatticeLoader from "@/components/ui/lattice-loader";
import { useAppearance } from "@/lib/theme-preference";

function GlassSurface({ radius = 999 }) {
  const { palette } = useAppearance();

  if (Platform.OS === "ios" && isLiquidGlassAvailable()) {
    return (
      <GlassView
        glassEffectStyle="regular"
        colorScheme={palette.glassTint}
        tintColor={
          palette.isDark
            ? "rgba(32, 34, 35, 0.72)"
            : "rgba(255, 255, 255, 0.68)"
        }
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
        borderColor: palette.border,
        backgroundColor: palette.isDark
          ? "rgba(32, 34, 35, 0.85)"
          : "rgba(255, 255, 255, 0.82)",
      }}
      pointerEvents="none"
    >
      <BlurView
        intensity={38}
        tint={palette.glassTint}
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
  const { palette } = useAppearance();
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
          tintColor={palette.ink}
        />
      ) : (
        <Ionicons name={androidIcon} size={iconSize + 2} color={palette.ink} />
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
      className="border border-black/10 active:opacity-80"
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
            colorScheme="light"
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

function formatChatTimestamp(dateValue, showTime) {
  const date = new Date(dateValue || Date.now());
  if (Number.isNaN(date.getTime())) return "";
  if (showTime) {
    return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  }
  return date.toLocaleDateString([], { month: "short", day: "numeric" });
}

function groupChatsByDate(chats) {
  const now = new Date();
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  ).getTime();
  const startOfYesterday = startOfToday - 86400000;
  const startOfWeek = startOfToday - 7 * 86400000;

  const buckets = {
    Today: [],
    Yesterday: [],
    "Previous 7 days": [],
    Earlier: [],
  };

  for (const chat of chats) {
    const ts = new Date(chat.updatedAt || Date.now()).getTime();
    if (ts >= startOfToday) {
      buckets.Today.push({ ...chat, dateLabel: formatChatTimestamp(ts, true) });
    } else if (ts >= startOfYesterday) {
      buckets.Yesterday.push({
        ...chat,
        dateLabel: formatChatTimestamp(ts, true),
      });
    } else if (ts >= startOfWeek) {
      buckets["Previous 7 days"].push({
        ...chat,
        dateLabel: formatChatTimestamp(ts, false),
      });
    } else {
      buckets.Earlier.push({
        ...chat,
        dateLabel: formatChatTimestamp(ts, false),
      });
    }
  }

  return Object.entries(buckets)
    .filter(([, items]) => items.length > 0)
    .map(([label, items]) => ({ label, items }));
}

export function ChatHistoryModal({
  visible,
  modalX,
  screenWidth,
  onSnapOpen,
  onClose,
  chats,
  loading = false,
  activeChatId,
  onSelectChat,
  onNewChat,
  onDeleteChat,
}) {
  const { palette } = useAppearance();
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const searchInputRef = useRef(null);

  const handleCloseModal = () => {
    setSearchOpen(false);
    setSearchQuery("");
    onClose();
  };

  // Swipe left anywhere inside the modal (including over the scrollable list) to close
  const closeGesture = usePanGesture({
    disableReanimated: true,
    runOnJS: true,
    activeOffsetX: [-12, 9999],
    failOffsetY: [-12, 12],
    cancelsTouchesInView: true,
    onUpdate: (e) => {
      const next = Math.min(0, Math.max(-screenWidth, e.translationX));
      modalX.setValue(next);
    },
    onDeactivate: (e) => {
      if (!e.canceled && (-e.translationX > screenWidth * 0.22 || e.velocityX < -320)) {
        setSearchOpen(false);
        setSearchQuery("");
        onClose();
      } else {
        onSnapOpen();
      }
    },
  });

  const backdropOpacity = modalX.interpolate({
    inputRange: [-screenWidth, 0],
    outputRange: [0, 1],
    extrapolate: "clamp",
  });

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredChats = normalizedQuery
    ? chats.filter((chat) =>
        (chat.title || "New Chat").toLowerCase().includes(normalizedQuery),
      )
    : chats;
  const groups = groupChatsByDate(filteredChats);

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      animationType="none"
      onRequestClose={handleCloseModal}
    >
      <GestureHandlerRootView style={{ flex: 1 }}>
        <Animated.View
          pointerEvents="none"
          renderToHardwareTextureAndroid
          shouldRasterizeIOS
          style={{
            position: "absolute",
            inset: 0,
            opacity: backdropOpacity,
          }}
        >
          <BlurView
            intensity={42}
            tint={palette.glassTint}
            experimentalBlurMethod="dimezisBlurView"
            style={{
              flex: 1,
              backgroundColor: palette.isDark
                ? "rgba(23, 24, 25, 0.54)"
                : "rgba(245, 245, 243, 0.48)",
            }}
          />
        </Animated.View>

        <GestureDetector gesture={closeGesture}>
          <Animated.View
            style={{
              flex: 1,
              backgroundColor: palette.isDark
                ? "rgba(23, 24, 25, 0.92)"
                : "rgba(245, 245, 243, 0.88)",
              transform: [{ translateX: modalX }],
            }}
          >
          <SafeAreaView className="mx-auto w-full max-w-[430px] flex-1 px-5 pb-6 pt-4">
            {/* Header */}
            <View className="mb-4 flex-row items-center justify-between gap-2">
              <View className="flex-row items-baseline gap-2.5">
                <Text
                  style={{ color: palette.ink }}
                  className="text-[24px] font-semibold tracking-tight"
                >
                  Conversations
                </Text>
                {loading && chats.length > 0 ? (
                  <LatticeLoader
                    status="working"
                    label="Syncing"
                    pattern="orbit"
                    color={palette.inkSecondary}
                    cellSize={4}
                    gap={2}
                    fontSize={12}
                    showTimer={false}
                  />
                ) : null}
              </View>

              <View className="flex-row items-center gap-2">
                <Pressable
                  onPress={() => {
                    const next = !searchOpen;
                    setSearchOpen(next);
                    if (next) {
                      setTimeout(() => searchInputRef.current?.focus(), 80);
                    } else {
                      setSearchQuery("");
                    }
                  }}
                  accessibilityLabel="Search conversations"
                  style={{
                    backgroundColor: palette.card,
                    borderColor: palette.border,
                  }}
                  className="h-10 w-10 items-center justify-center rounded-full border active:opacity-75"
                >
                  <Ionicons name="search" size={18} color={palette.ink} />
                </Pressable>

                <Pressable
                  onPress={() => {
                    onNewChat();
                    handleCloseModal();
                  }}
                  accessibilityLabel="New conversation"
                  style={{ backgroundColor: palette.primaryActionBg }}
                  className="h-10 w-10 items-center justify-center rounded-full active:opacity-85"
                >
                  <Ionicons name="add" size={20} color={palette.primaryActionInk} />
                </Pressable>

                <Pressable
                  onPress={handleCloseModal}
                  accessibilityLabel="Close conversations"
                  style={{
                    backgroundColor: palette.card,
                    borderColor: palette.border,
                  }}
                  className="h-10 w-10 items-center justify-center rounded-full border active:opacity-75"
                >
                  <Ionicons name="close" size={18} color={palette.ink} />
                </Pressable>
              </View>
            </View>

            {/* Collapsible Search Bar */}
            {searchOpen ? (
              <View
                style={{
                  backgroundColor: palette.card,
                  borderColor: palette.border,
                }}
                className="mb-4 flex-row items-center rounded-2xl border px-4"
              >
                <TextInput
                  ref={searchInputRef}
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  placeholder="Search conversations..."
                  placeholderTextColor={palette.inkSecondary}
                  style={{ color: palette.ink }}
                  className="h-11 flex-1 text-[15px]"
                />
                {searchQuery ? (
                  <Pressable
                    onPress={() => setSearchQuery("")}
                    hitSlop={8}
                    className="p-1 active:opacity-60"
                  >
                    <Ionicons
                      name="close-circle"
                      size={18}
                      color={palette.inkSecondary}
                    />
                  </Pressable>
                ) : null}
              </View>
            ) : null}

            <ScrollView
              simultaneousWith={closeGesture}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingBottom: 24, gap: 20 }}
            >
              {loading && chats.length === 0 ? (
                <View
                  style={{
                    backgroundColor: palette.card,
                    borderColor: palette.border,
                  }}
                  className="items-center rounded-[24px] border py-8"
                >
                  <LatticeLoader
                    status="working"
                    label="Loading conversations"
                    pattern="orbit"
                    grid={3}
                    shape="round"
                    color={palette.inkSecondary}
                    cellSize={6}
                    gap={2}
                    fontSize={13}
                    step={90}
                    idleOpacity={0.15}
                    showTimer={false}
                  />
                </View>
              ) : groups.length === 0 ? (
                <View
                  style={{
                    backgroundColor: palette.card,
                    borderColor: palette.border,
                  }}
                  className="rounded-[24px] border px-4 py-6"
                >
                  <Text
                    style={{ color: palette.inkSecondary }}
                    className="text-center text-[13px]"
                  >
                    {normalizedQuery
                      ? "No matching conversations."
                      : "No saved conversations yet."}
                  </Text>
                </View>
              ) : (
                groups.map((group) => (
                  <View key={group.label}>
                    <Text
                      style={{ color: palette.inkSecondary }}
                      className="mb-2 text-[11px] font-medium uppercase tracking-[0.5px]"
                    >
                      {group.label}
                    </Text>

                    <View
                      style={{
                        backgroundColor: palette.card,
                        borderColor: palette.border,
                      }}
                      className="rounded-[24px] border px-4"
                    >
                      {group.items.map((chat, idx) => {
                        const isSelected = chat._id === activeChatId;
                        const count = chat.messages?.length || 0;
                        return (
                          <View
                            key={chat._id}
                            style={
                              idx < group.items.length - 1
                                ? {
                                    borderBottomWidth: 1,
                                    borderBottomColor: palette.border,
                                  }
                                : undefined
                            }
                            className="flex-row items-center justify-between gap-3 py-3.5"
                          >
                            <Pressable
                              onPress={() => {
                                onSelectChat(chat);
                                handleCloseModal();
                              }}
                              className="min-w-0 flex-1 active:opacity-70"
                            >
                              <View className="flex-row items-center gap-2">
                                <Text
                                  numberOfLines={1}
                                  style={{
                                    color: isSelected
                                      ? palette.accentDeep
                                      : palette.ink,
                                  }}
                                  className="shrink text-[15px] font-medium"
                                >
                                  {chat.title || "New Chat"}
                                </Text>
                                {isSelected ? (
                                  <View
                                    style={{ backgroundColor: palette.accentSoft }}
                                    className="rounded-full px-2 py-0.5"
                                  >
                                    <Text
                                      style={{ color: palette.accentDeep }}
                                      className="text-[10px] font-medium"
                                    >
                                      Active
                                    </Text>
                                  </View>
                                ) : null}
                              </View>
                              <Text
                                style={{ color: palette.inkSecondary }}
                                className="mt-0.5 text-[13px]"
                              >
                                {chat.dateLabel} · {count}{" "}
                                {count === 1 ? "message" : "messages"}
                              </Text>
                            </Pressable>

                            <Pressable
                              onPress={() => onDeleteChat(chat._id)}
                              accessibilityLabel={`Delete ${chat.title || "conversation"}`}
                              hitSlop={8}
                              className="shrink-0 p-1.5 active:opacity-60"
                            >
                              <Ionicons
                                name="trash-outline"
                                size={18}
                                color={palette.error}
                              />
                            </Pressable>
                          </View>
                        );
                      })}
                    </View>
                  </View>
                ))
              )}
            </ScrollView>
          </SafeAreaView>
          </Animated.View>
        </GestureDetector>
      </GestureHandlerRootView>
    </Modal>
  );
}

const HTML_TAG_CHECK_RE = /<\/?(?:h1|h2|p|ul|ol|li|strong|b|em|code|pre|br)\b/i;
const HTML_TOKEN_RE =
  /(<\/?(?:h1|h2|p|ul|ol|li|strong|b|em|code|pre|br)\b[^>]*\/?>)/gi;
const MONO_FONT = Platform.OS === "ios" ? "Menlo" : "monospace";

function decodeHtmlEntities(str) {
  return str
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'");
}

function getInlineTextStyle(activeTags, palette) {
  const style = {};
  if (activeTags.includes("h1")) {
    style.fontSize = 22;
    style.lineHeight = 29;
    style.fontWeight = "700";
    style.color = palette.ink;
  } else if (activeTags.includes("h2")) {
    style.fontSize = 18;
    style.lineHeight = 26;
    style.fontWeight = "600";
    style.color = palette.ink;
  }

  if (activeTags.includes("strong") || activeTags.includes("b")) {
    style.fontWeight = "700";
    style.color = palette.ink;
  }
  if (activeTags.includes("em")) {
    style.fontStyle = "italic";
  }
  if (activeTags.includes("pre")) {
    style.fontFamily = MONO_FONT;
    style.fontSize = 13.5;
    style.lineHeight = 20;
    style.color = palette.ink;
    style.backgroundColor = palette.surfaceSecondary;
  } else if (activeTags.includes("code")) {
    style.fontFamily = MONO_FONT;
    style.fontSize = 14;
    style.color = palette.accentDeep;
    style.backgroundColor = palette.accentSoft;
  }
  return Object.keys(style).length > 0 ? style : undefined;
}

function renderHtmlNodes(rawHtml, palette) {
  const cleaned = String(rawHtml || "")
    .replace(/^\s*```(?:html)?\s*/i, "")
    .replace(/\s*```\s*$/, "")
    .replace(/<\/?(?:html|head|body|script)[^>]*>/gi, "");

  const parts = cleaned.split(HTML_TOKEN_RE).filter(Boolean);
  const nodes = [];
  const activeTags = [];
  const listStack = [];
  let trailingNewlines = 0;

  const pushNewline = (maxAllowed = 2) => {
    if (trailingNewlines >= maxAllowed) return;
    nodes.push("\n");
    trailingNewlines += 1;
  };

  parts.forEach((part, idx) => {
    const tagMatch = /^<(\/)?([a-z0-9]+)\b[^>]*\/?>$/i.exec(part);
    if (!tagMatch) {
      const inPre = activeTags.includes("pre");
      const decoded = decodeHtmlEntities(part);
      if (!inPre) {
        if (/^\s+$/.test(decoded)) return;
        const normalized =
          trailingNewlines > 0
            ? decoded.replace(/\s+/g, " ").replace(/^\s+/, "")
            : decoded.replace(/\s+/g, " ");
        if (!normalized) return;
        const style = getInlineTextStyle(activeTags, palette);
        nodes.push(
          style ? (
            <Text key={`t-${idx}`} style={style}>
              {normalized}
            </Text>
          ) : (
            normalized
          ),
        );
        trailingNewlines = 0;
        return;
      }

      const trimmedPre = decoded.replace(/^\n+|\n+$/g, "");
      if (!trimmedPre) return;
      nodes.push(
        <Text key={`pre-${idx}`} style={getInlineTextStyle(activeTags, palette)}>
          {` ${trimmedPre} `}
        </Text>,
      );
      trailingNewlines = 0;
      return;
    }

    const isClosing = Boolean(tagMatch[1]);
    const tag = tagMatch[2].toLowerCase();

    if (tag === "br") {
      if (nodes.length > 0) pushNewline(2);
      return;
    }

    if (!isClosing) {
      if ((tag === "h1" || tag === "h2" || tag === "p" || tag === "pre") && nodes.length > 0) {
        pushNewline(1);
      }
      if (tag === "ul") listStack.push({ type: "ul", count: 0 });
      if (tag === "ol") listStack.push({ type: "ol", count: 0 });
      if (tag === "li") {
        if (nodes.length > 0 && trailingNewlines === 0) pushNewline(1);
        const currentList = listStack[listStack.length - 1];
        if (currentList?.type === "ol") {
          currentList.count += 1;
          nodes.push(
            <Text key={`li-${idx}`} style={{ fontWeight: "600", color: palette.accentDeep }}>
              {`${currentList.count}. `}
            </Text>,
          );
        } else {
          nodes.push(
            <Text key={`li-${idx}`} style={{ fontWeight: "700", color: palette.accent }}>
              {"• "}
            </Text>,
          );
        }
        trailingNewlines = 0;
      }
      activeTags.push(tag);
      return;
    }

    const lastIdx = activeTags.lastIndexOf(tag);
    if (lastIdx !== -1) activeTags.splice(lastIdx, 1);

    if (tag === "ul" || tag === "ol") {
      listStack.pop();
    }
    if (tag === "h1" || tag === "h2" || tag === "p" || tag === "li" || tag === "pre") {
      pushNewline(1);
    }
  });

  while (nodes.length > 0 && nodes[nodes.length - 1] === "\n") {
    nodes.pop();
  }
  return nodes;
}

export function FormattedChatReply({ text }) {
  const { palette } = useAppearance();
  const value = String(text || "");
  if (!HTML_TAG_CHECK_RE.test(value)) {
    return (
      <Text
        selectable
        style={{ color: palette.ink }}
        className="w-full px-1 py-1 text-[17px] leading-7"
      >
        {value}
      </Text>
    );
  }

  return (
    <Text
      selectable
      style={{ color: palette.ink }}
      className="w-full px-1 py-1 text-[16px] leading-[25px]"
    >
      {renderHtmlNodes(value, palette)}
    </Text>
  );
}
