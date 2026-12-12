import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useIsFocused, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Easing,
  Keyboard,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import chatBotOrb from "@/assets/images/chat-bot-orb.png";
import {
  ChatHistoryModal,
  FormattedChatReply,
  GlassCircleButton,
  GlassPill,
  MicGradientButton,
} from "@/components/ui/chat-ui";
import { GradientOrb } from "@/components/ui/gradient-orb";
import { useSessionUser } from "@/hooks/use-session";
import { useVoiceAgent } from "@/hooks/use-voice-agent";
import {
  deleteUserChat,
  loadUserChats,
  saveVoiceTurn,
  sendChatMessage,
} from "@/lib/chat-client";
import { useAppearance } from "@/lib/theme-preference";

const SUGGESTIONS = [
  "Tell me a fun fact!",
  "Recommend a movie to watch.",
  "Help me plan my day.",
  "Explain AI in simple terms.",
];

export default function ChatsScreen() {
  const isFocused = useIsFocused();
  const { startVoice } = useLocalSearchParams();
  const insets = useSafeAreaInsets();
  const user = useSessionUser();
  const { palette } = useAppearance();
  const scrollRef = useRef(null);
  const rootRef = useRef(null);

  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const restBottom =
    Platform.OS === "ios"
      ? Math.max(insets.bottom, 12) + 8
      : Math.max(insets.bottom + 68, 80);

  const [chats, setChats] = useState([]);
  const [loadingChats, setLoadingChats] = useState(true);
  const [activeChatId, setActiveChatId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  // Full-screen modal sliding in from the left edge
  const [modalVisible, setModalVisible] = useState(false);
  const [modalX] = useState(() => new Animated.Value(-screenWidth));

  // Smooth fade animation between normal chat UI and voice orbiz mode
  const [voiceAnim] = useState(() => new Animated.Value(0));
  const [showOrbiz, setShowOrbiz] = useState(false);
  const [bottomPad] = useState(() => new Animated.Value(restBottom));

  const lastVoiceParamRef = useRef(null);

  const activeChatIdRef = useRef(activeChatId);
  const voiceSaveChainRef = useRef(Promise.resolve());
  const rootBottomRef = useRef(screenHeight);
  const restBottomRef = useRef(restBottom);
  const kbOpenRef = useRef(false);
  const messageCountRef = useRef(0);

  useEffect(() => {
    activeChatIdRef.current = activeChatId;
  }, [activeChatId]);

  // Load saved chats for current user
  useEffect(() => {
    let active = true;
    loadUserChats()
      .then((list) => {
        if (active) setChats(list);
      })
      .catch(() => {
        // Keep empty state cleanly when offline or before login completes
      })
      .finally(() => {
        if (active) setLoadingChats(false);
      });
    return () => {
      active = false;
    };
  }, [user?.id]);

  useEffect(() => {
    restBottomRef.current = restBottom;
    if (!kbOpenRef.current) {
      bottomPad.setValue(restBottom);
    }
  }, [restBottom, bottomPad]);

  useEffect(() => {
    messageCountRef.current = messages.length;
  }, [messages.length]);

  useEffect(() => {
    const showEvent =
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent =
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";

    const showSub = Keyboard.addListener(showEvent, (e) => {
      kbOpenRef.current = true;
      const screenY = e?.endCoordinates?.screenY;
      const kbHeight = e?.endCoordinates?.height || 0;
      const overlap =
        typeof screenY === "number"
          ? Math.max(0, rootBottomRef.current - screenY)
          : kbHeight;
      const target = overlap > 0 ? overlap + 8 : 8;

      Animated.timing(bottomPad, {
        toValue: target,
        duration: Platform.OS === "ios" ? Math.min(e?.duration || 140, 140) : 95,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }).start();

      if (messageCountRef.current > 0) {
        requestAnimationFrame(() =>
          scrollRef.current?.scrollToEnd({ animated: true }),
        );
      }
    });

    const hideSub = Keyboard.addListener(hideEvent, (e) => {
      kbOpenRef.current = false;
      Animated.timing(bottomPad, {
        toValue: restBottomRef.current,
        duration: Platform.OS === "ios" ? Math.min(e?.duration || 150, 150) : 120,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }).start();
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [bottomPad]);

  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 60);
    }
  }, [messages.length, sending]);

  const animateModalOpen = useCallback(
    (fromLeftEdge = false) => {
      Keyboard.dismiss();
      if (fromLeftEdge) {
        modalX.setValue(-screenWidth);
      }
      setModalVisible(true);
      Animated.timing(modalX, {
        toValue: 0,
        duration: 280,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    },
    [modalX, screenWidth],
  );

  const closeModal = useCallback(() => {
    Animated.timing(modalX, {
      toValue: -screenWidth,
      duration: 240,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) {
        setModalVisible(false);
      }
    });
  }, [modalX, screenWidth]);

  // Save spoken voice turns sequentially in the background so multi-turn voice chats share one chat ID
  const handleVoiceTurnComplete = ({ userText, assistantText }) => {
    const newMsgs = [
      { role: "user", text: userText },
      { role: "assistant", text: assistantText },
    ];
    setMessages((prev) => [...prev, ...newMsgs]);

    voiceSaveChainRef.current = voiceSaveChainRef.current.then(async () => {
      try {
        const data = await saveVoiceTurn({
          chatId: activeChatIdRef.current,
          title: userText.slice(0, 18),
          userText,
          assistantText,
        });
        if (data.chat?._id) {
          activeChatIdRef.current = data.chat._id;
          setActiveChatId(data.chat._id);
          setChats((prev) => [
            data.chat,
            ...prev.filter((c) => c._id !== data.chat._id),
          ]);
        }
      } catch (err) {
        setError(err?.message || "Could not save voice turn.");
      }
    });
  };

  const {
    status: voiceStatus,
    sessionActive,
    error: voiceError,
    metering,
    toggleSession,
    dismissError: dismissVoiceError,
  } = useVoiceAgent({ onTurnComplete: handleVoiceTurnComplete });

  // Swipe right from left edge to drag open the conversations modal
  const screenPan = useMemo(() => {
    const isEdgeRightSwipe = (_, gesture) =>
      !sessionActive &&
      !modalVisible &&
      gesture.x0 <= 48 &&
      gesture.dx > 10 &&
      Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.2;

    const finishOpenSwipe = (_, gesture) => {
      if (gesture.dx > screenWidth * 0.22 || gesture.vx > 0.3) {
        animateModalOpen(false);
      } else {
        closeModal();
      }
    };

    return PanResponder.create({
      onMoveShouldSetPanResponder: isEdgeRightSwipe,
      onMoveShouldSetPanResponderCapture: isEdgeRightSwipe,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        Keyboard.dismiss();
        modalX.setValue(-screenWidth);
        setModalVisible(true);
      },
      onPanResponderMove: (_, gesture) => {
        const next = Math.min(0, Math.max(-screenWidth, -screenWidth + gesture.dx));
        modalX.setValue(next);
      },
      onPanResponderRelease: finishOpenSwipe,
      onPanResponderTerminate: finishOpenSwipe,
    });
  }, [sessionActive, modalVisible, modalX, screenWidth, animateModalOpen, closeModal]);

  // Fade chat UI out and orbiz + mic in when voice talking starts, and reverse on stop
  useEffect(() => {
    Animated.timing(voiceAnim, {
      toValue: sessionActive ? 1 : 0,
      duration: 320,
      easing: Easing.inOut(Easing.ease),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished && !sessionActive) {
        setShowOrbiz(false);
      }
    });
  }, [sessionActive, voiceAnim]);

  useEffect(() => {
    const param = Array.isArray(startVoice) ? startVoice[0] : startVoice;
    if (!param || param === lastVoiceParamRef.current) return;
    lastVoiceParamRef.current = param;
    if (!sessionActive) {
      Keyboard.dismiss();
      void toggleSession();
    }
  }, [startVoice, sessionActive, toggleSession]);

  const handleToggleVoice = async () => {
    Keyboard.dismiss();
    if (!sessionActive) {
      setShowOrbiz(true);
    }
    await toggleSession();
  };

  const isBusy = voiceStatus === "transcribing" || voiceStatus === "thinking";
  const isSpeaking = voiceStatus === "speaking";
  const orbHue = isSpeaking ? 135 : isBusy ? 35 : 0;
  const voiceLevel =
    voiceStatus === "listening"
      ? Math.max(0, Math.min(1, (metering + 55) / 43))
      : 0;

  const uiOpacity = voiceAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0],
  });

  const startNewChat = () => {
    setActiveChatId(null);
    activeChatIdRef.current = null;
    setMessages([]);
    setInput("");
    setError("");
  };

  const handleSelectChat = (chat) => {
    setActiveChatId(chat._id);
    activeChatIdRef.current = chat._id;
    setMessages(chat.messages || []);
    setError("");
  };

  const handleDeleteChat = async (chatId) => {
    try {
      await deleteUserChat(chatId);
      setChats((prev) => prev.filter((c) => c._id !== chatId));
      if (activeChatId === chatId) {
        startNewChat();
      }
    } catch (err) {
      setError(err?.message || "Failed to delete chat.");
    }
  };

  const handleSend = async (customText) => {
    const text = (typeof customText === "string" ? customText : input).trim();
    if (!text || sending) return;

    const nextMessages = [...messages, { role: "user", text }];
    const initialTitle = (nextMessages[0]?.text || text).slice(0, 18);

    setMessages(nextMessages);
    if (typeof customText !== "string") setInput("");
    setError("");
    setSending(true);

    try {
      const data = await sendChatMessage({
        chatId: activeChatIdRef.current,
        title: initialTitle,
        messages: nextMessages,
      });

      if (data.chat?._id) {
        activeChatIdRef.current = data.chat._id;
        setActiveChatId(data.chat._id);
        setMessages(
          data.chat.messages || [
            ...nextMessages,
            { role: "assistant", text: data.reply },
          ],
        );
        setChats((prev) => [
          data.chat,
          ...prev.filter((c) => c._id !== data.chat._id),
        ]);
      } else if (data.reply) {
        setMessages((prev) => [...prev, { role: "assistant", text: data.reply }]);
      }
    } catch (err) {
      setError(err?.message || "Could not get reply.");
    } finally {
      setSending(false);
    }
  };

  const isEmpty = messages.length === 0;

  return (
    <View
      ref={rootRef}
      onLayout={() => {
        rootRef.current?.measureInWindow((_, y, __, height) => {
          if (height > 0) {
            rootBottomRef.current = y + height;
          }
        });
      }}
      style={{ flex: 1, backgroundColor: palette.surface }}
      {...screenPan.panHandlers}
    >
      {isFocused ? <StatusBar style={palette.statusBar} /> : null}

      <SafeAreaView className="z-20 flex-1" edges={["top"]}>
        <Animated.View style={{ flex: 1, paddingBottom: bottomPad }}>
          <View className="relative flex-1">
            {/* Normal Chat UI: smoothly fades out when voice mode opens */}
            <Animated.View
              style={{ flex: 1, opacity: uiOpacity }}
              pointerEvents={sessionActive ? "none" : "auto"}
            >
              {/* Top bar */}
              <View className="flex-row items-center justify-between px-4 pb-2 pt-2">
              <GlassCircleButton
                onPress={() => animateModalOpen(true)}
                accessibilityLabel="Open chat history"
                iosSymbol="line.3.horizontal"
                androidIcon="menu"
                size={52}
                iconSize={22}
              />


                <GlassCircleButton
                  onPress={startNewChat}
                  accessibilityLabel="New chat"
                  iosSymbol="square.and.pencil"
                  androidIcon="create-outline"
                  size={52}
                  iconSize={22}

                />
              </View>

              <View className="flex-1">
                {isEmpty ? (
                  <Pressable
                    onPress={Keyboard.dismiss}
                    className="flex-1 items-center justify-center px-6"
                  >
                    <Image
                      source={chatBotOrb}
                      contentFit="contain"
                      style={{ width: 176, height: 176 }}
                    />
                    <Text
                      style={{ color: palette.inkSecondary }}
                      className="mt-5 text-[14px] font-medium"
                    >
                      Hello {user?.username || "there"}
                    </Text>
                    <Text
                      style={{ color: palette.ink }}
                      className="mt-2 text-center text-[28px] font-semibold leading-[34px] tracking-tight"
                    >
                      How can I help{"\n"}you today?
                    </Text>
                  </Pressable>
                ) : (
                  <ScrollView
                    ref={scrollRef}
                    className="flex-1 px-4"
                    contentContainerStyle={{
                      flexGrow: 1,
                      paddingVertical: 14,
                    }}
                    keyboardDismissMode="on-drag"
                    keyboardShouldPersistTaps="handled"
                  >
                    <Pressable
                      onPress={Keyboard.dismiss}
                      style={{ flexGrow: 1, gap: 16 }}
                    >
                      {messages.map((msg, idx) => {
                        const isUser = msg.role === "user";
                        return isUser ? (
                          <View key={msg._id || idx} className="flex-row justify-end">
                            <View
                              style={{ backgroundColor: palette.userBubbleBg }}
                              className="max-w-[82%] rounded-[20px] rounded-br-[8px] px-4 py-3"
                            >
                              <Text
                                style={{ color: palette.userBubbleInk }}
                                className="text-[15px] leading-[22px]"
                              >
                                {msg.text}
                              </Text>
                            </View>
                          </View>
                        ) : (
                          <FormattedChatReply
                            key={msg._id || idx}
                            text={msg.text}
                          />
                        );
                      })}

                      {sending ? (
                        <View className="flex-row items-center gap-2.5 px-1 py-2">
                          <ActivityIndicator size="small" color={palette.accent} />
                          <Text
                            style={{ color: palette.inkSecondary }}
                            className="text-[15px]"
                          >
                            Thinking...
                          </Text>
                        </View>
                      ) : null}
                    </Pressable>
                  </ScrollView>
                )}

                {error || voiceError ? (
                  <Pressable onPress={dismissVoiceError}>
                    <Text
                      style={{ color: palette.error }}
                      className="px-5 pb-2 text-center text-xs"
                    >
                      {error || voiceError}
                    </Text>
                  </Pressable>
                ) : null}

                {isEmpty ? (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    className="max-h-12 flex-grow-0"
                    contentContainerStyle={{
                      paddingHorizontal: 16,
                      gap: 8,
                      alignItems: "center",
                    }}
                  >
                    {SUGGESTIONS.map((item) => (
                      <Pressable
                        key={item}
                        onPress={() => handleSend(item)}
                        style={{
                          backgroundColor: palette.card,
                          borderColor: palette.border,
                        }}
                        className="rounded-full border px-4 py-2 active:opacity-75"
                      >
                        <Text
                          style={{ color: palette.ink }}
                          className="text-[12px] font-medium"
                        >
                          {item}
                        </Text>
                      </Pressable>
                    ))}
                  </ScrollView>
                ) : null}

                {/* Bottom glass composer row */}
                <View className="flex-row items-center gap-2.5 px-4 pb-1 pt-2">
                  <GlassPill style={{ flex: 1 }}>
                    <View className="h-[52px] flex-row items-center pl-4 pr-1.5">
                      <TextInput
                        value={input}
                        onChangeText={setInput}
                        onSubmitEditing={() => handleSend()}
                        returnKeyType="send"
                        placeholder="Ask anything..."
                        placeholderTextColor={palette.inkSecondary}
                        style={{ color: palette.ink }}
                        className="flex-1 text-[15px]"
                      />

                      {input.trim().length > 0 ? (
                        <Pressable
                          onPress={() => handleSend()}
                          disabled={sending}
                          accessibilityLabel="Send message"
                          style={{ backgroundColor: palette.primaryActionBg }}
                          className="h-10 w-10 items-center justify-center rounded-full active:opacity-75"
                        >
                          <Ionicons
                            name="arrow-up"
                            size={20}
                            color={palette.primaryActionInk}
                          />
                        </Pressable>
                      ) : null}
                    </View>
                  </GlassPill>

                  <MicGradientButton
                    onPress={handleToggleVoice}
                    active={false}
                    size={52}
                  />
                </View>
              </View>
            </Animated.View>

            {/* Voice Talking Mode: only orbiz (in place of bot image) + mic button on same backdrop */}
            {showOrbiz || sessionActive ? (
              <Animated.View
                style={{ position: "absolute", inset: 0, opacity: voiceAnim }}
                pointerEvents={sessionActive ? "box-none" : "none"}
              >
                <View
                  className="flex-1 items-center justify-center px-6"
                  pointerEvents="none"
                >
                  <View className="h-80 w-80">
                    <GradientOrb
                      paused={!sessionActive}
                      config={{
                        background: "transparent",
                        hue: orbHue,
                        rotationSpeed: isSpeaking ? 0.65 : isBusy ? 1.1 : 0.35,
                        reactivity: voiceLevel,
                        isSpeaking,
                      }}
                    />
                  </View>
                </View>

                <View className="items-center pb-2">
                  <MicGradientButton
                    onPress={handleToggleVoice}
                    active={sessionActive}
                    size={60}
                  />
                </View>
              </Animated.View>
            ) : null}
          </View>
        </Animated.View>
      </SafeAreaView>

      <ChatHistoryModal
        visible={modalVisible}
        modalX={modalX}
        screenWidth={screenWidth}
        onSnapOpen={() => animateModalOpen(false)}
        onClose={closeModal}
        chats={chats}
        loading={loadingChats}
        activeChatId={activeChatId}
        onSelectChat={handleSelectChat}
        onNewChat={startNewChat}
        onDeleteChat={handleDeleteChat}
      />
    </View>
  );
}
