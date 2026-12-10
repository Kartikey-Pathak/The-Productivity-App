import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useFocusEffect, useIsFocused } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";

import LatticeLoader from "@/components/ui/lattice-loader";
import { useSessionUser } from "@/hooks/use-session";
import {
  clearUserApiKey,
  getStoredApiKeys,
  saveUserApiKey,
} from "@/lib/api-keys-client";
import { logoutUser } from "@/lib/auth-client";
import { APPEARANCE_MODES, useAppearance } from "@/lib/theme-preference";

const MODE_LABELS = {
  hybrid: "Hybrid",
  light: "Light",
  dark: "Dark",
};

const PROVIDER_META = {
  elevenlabs: {
    title: "ElevenLabs API Key",
    subtitle: "Stored safely on your device and used for voice speech.",
    placeholder: "sk_...",
  },
  groq: {
    title: "Groq API Key",
    subtitle: "Stored safely on your device and used for AI chat & voice.",
    placeholder: "gsk_...",
  },
};

function formatResetDate(unixSeconds) {
  if (!unixSeconds) return "";
  const date = new Date(unixSeconds * 1000);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString([], { month: "short", day: "numeric" });
}

function KeyActionBar({ hasCustomKey, label, onAddOrEdit, onRemove, palette }) {
  return (
    <View
      style={{ borderTopWidth: 1, borderTopColor: palette.border }}
      className="flex-row items-center justify-between gap-2 pt-3"
    >
      {hasCustomKey ? (
        <>
          <View className="flex-row items-center gap-1.5">
            <Ionicons name="key-outline" size={14} color={palette.accentDeep} />
            <Text
              style={{ color: palette.accentDeep }}
              className="text-[12px] font-medium"
            >
              Custom key saved
            </Text>
          </View>
          <View className="flex-row items-center gap-2">
            <Pressable
              onPress={onAddOrEdit}
              style={{ backgroundColor: palette.surfaceSecondary }}
              className="rounded-full px-3 py-1.5 active:opacity-75"
            >
              <Text
                style={{ color: palette.ink }}
                className="text-[12px] font-medium"
              >
                Update
              </Text>
            </Pressable>
            <Pressable
              onPress={onRemove}
              style={{
                backgroundColor: palette.isDark ? "#332224" : "#F5E8E8",
              }}
              className="rounded-full px-3 py-1.5 active:opacity-75"
            >
              <Text
                style={{ color: palette.error }}
                className="text-[12px] font-medium"
              >
                Remove
              </Text>
            </Pressable>
          </View>
        </>
      ) : (
        <Pressable
          onPress={onAddOrEdit}
          style={{ backgroundColor: palette.surfaceSecondary }}
          className="flex-1 flex-row items-center justify-center gap-1.5 rounded-2xl py-2.5 active:opacity-75"
        >
          <Ionicons name="key-outline" size={15} color={palette.ink} />
          <Text
            style={{ color: palette.ink }}
            className="text-[12px] font-medium"
          >
            {label}
          </Text>
        </Pressable>
      )}
    </View>
  );
}

export default function SettingsScreen() {
  const isFocused = useIsFocused();
  const insets = useSafeAreaInsets();
  const user = useSessionUser();
  const { mode, palette, setAppearance } = useAppearance();

  const [savedKeys, setSavedKeys] = useState({
    elevenLabsKey: "",
    groqKey: "",
  });

  const [voiceUsage, setVoiceUsage] = useState(null);
  const [loadingVoice, setLoadingVoice] = useState(true);
  const [voiceError, setVoiceError] = useState("");

  const [groqUsage, setGroqUsage] = useState(null);
  const [loadingGroq, setLoadingGroq] = useState(true);
  const [groqError, setGroqError] = useState("");

  const [keyProvider, setKeyProvider] = useState(null);
  const [keyInput, setKeyInput] = useState("");
  const [hideKey, setHideKey] = useState(true);
  const [savingKey, setSavingKey] = useState(false);

  const [logoutModalOpen, setLogoutModalOpen] = useState(false);

  const fetchElevenLabs = useCallback(async (customKey) => {
    setLoadingVoice(true);
    setVoiceError("");
    try {
      const headers = customKey ? { "x-elevenlabs-key": customKey } : {};
      const response = await fetch("/api/voice-usage", { headers });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || "Could not load ElevenLabs usage.");
      }
      setVoiceUsage(data);
    } catch (err) {
      setVoiceUsage(null);
      setVoiceError(err?.message || "Could not load ElevenLabs usage.");
    } finally {
      setLoadingVoice(false);
    }
  }, []);

  const fetchGroq = useCallback(async (customKey) => {
    setLoadingGroq(true);
    setGroqError("");
    try {
      const headers = customKey ? { "x-groq-key": customKey } : {};
      const response = await fetch("/api/groq-usage", { headers });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || "Could not load Groq usage.");
      }
      setGroqUsage(data);
    } catch (err) {
      setGroqUsage(null);
      setGroqError(err?.message || "Could not load Groq usage.");
    } finally {
      setLoadingGroq(false);
    }
  }, []);

  const refreshAllUsage = useCallback(async () => {
    const keys = await getStoredApiKeys();
    setSavedKeys(keys);
    await Promise.all([
      fetchElevenLabs(keys.elevenLabsKey),
      fetchGroq(keys.groqKey),
    ]);
  }, [fetchElevenLabs, fetchGroq]);

  useFocusEffect(
    useCallback(() => {
      void refreshAllUsage();
    }, [refreshAllUsage]),
  );

  const openKeyModal = (provider) => {
    setKeyProvider(provider);
    setKeyInput(
      provider === "elevenlabs" ? savedKeys.elevenLabsKey : savedKeys.groqKey,
    );
    setHideKey(true);
  };

  const handleSaveKey = async () => {
    if (!keyProvider || savingKey) return;
    setSavingKey(true);
    try {
      const clean = keyInput.trim();
      await saveUserApiKey(keyProvider, clean);
      const next = await getStoredApiKeys();
      setSavedKeys(next);
      const editedProvider = keyProvider;
      setKeyProvider(null);
      if (editedProvider === "elevenlabs") {
        await fetchElevenLabs(next.elevenLabsKey);
      } else {
        await fetchGroq(next.groqKey);
      }
    } finally {
      setSavingKey(false);
    }
  };

  const handleRemoveKey = async (provider) => {
    await clearUserApiKey(provider);
    const next = await getStoredApiKeys();
    setSavedKeys(next);
    if (provider === "elevenlabs") {
      await fetchElevenLabs("");
    } else {
      await fetchGroq("");
    }
  };

  const displayName = user?.username?.trim() || "User";
  const displayEmail = user?.email?.trim() || "Signed in";
  const avatarInitial = displayName.charAt(0).toUpperCase();

  const voiceUsedPct =
    voiceUsage?.characterLimit > 0
      ? Math.min(
          100,
          Math.round((voiceUsage.characterCount / voiceUsage.characterLimit) * 100),
        )
      : 0;
  const voiceResetText = formatResetDate(voiceUsage?.nextResetUnix);

  const groqUsedPct =
    groqUsage?.limitRequests > 0
      ? Math.min(
          100,
          Math.round((groqUsage.usedRequests / groqUsage.limitRequests) * 100),
        )
      : 0;

  const bottomSpace =
    Math.max(insets.bottom, 20) + (Platform.OS === "ios" ? 24 : 92);
  const modalMeta = keyProvider ? PROVIDER_META[keyProvider] : null;

  return (
    <View style={{ flex: 1, backgroundColor: palette.surface }}>
      {isFocused ? <StatusBar style={palette.statusBar} /> : null}

      <SafeAreaView className="flex-1" edges={["top"]}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: 20,
            paddingTop: 16,
            paddingBottom: bottomSpace,
            gap: 24,
            maxWidth: 430,
            width: "100%",
            alignSelf: "center",
          }}
        >
          {/* Header */}
          <Text
            style={{ color: palette.ink }}
            className="text-[24px] font-semibold leading-[30px] tracking-tight"
          >
            Settings
          </Text>

          {/* Profile Card (Picture, Name, Email only) */}
          <View
            style={{
              backgroundColor: palette.card,
              borderColor: palette.border,
            }}
            className="flex-row items-center gap-3.5 rounded-[24px] border p-4"
          >
            {user?.avatar ? (
              <Image
                source={{ uri: user.avatar }}
                contentFit="cover"
                style={{
                  width: 52,
                  height: 52,
                  borderRadius: 26,
                  borderWidth: 1,
                  borderColor: palette.border,
                }}
              />
            ) : (
              <View
                style={{
                  width: 52,
                  height: 52,
                  borderRadius: 26,
                  backgroundColor: palette.surfaceSecondary,
                  borderColor: palette.border,
                }}
                className="items-center justify-center border"
              >
                <Text
                  style={{ color: palette.ink }}
                  className="text-[18px] font-semibold"
                >
                  {avatarInitial}
                </Text>
              </View>
            )}

            <View className="min-w-0 flex-1">
              <Text
                numberOfLines={1}
                style={{ color: palette.ink }}
                className="text-[17px] font-medium leading-[23px]"
              >
                {displayName}
              </Text>
              <Text
                numberOfLines={1}
                style={{ color: palette.inkSecondary }}
                className="mt-0.5 text-[13px] leading-[19px]"
              >
                {displayEmail}
              </Text>
            </View>
          </View>

          {/* Voice Usage (ElevenLabs) */}
          <View>
            <Text
              style={{ color: palette.inkSecondary }}
              className="mb-2 text-[11px] font-medium uppercase tracking-[0.5px]"
            >
              Voice usage
            </Text>

            <View
              style={{
                backgroundColor: palette.card,
                borderColor: palette.border,
              }}
              className="gap-3 rounded-[24px] border p-4"
            >
              {loadingVoice && !voiceUsage ? (
                <View className="items-center py-2">
                  <LatticeLoader
                    status="working"
                    label="Loading ElevenLabs usage"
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
              ) : voiceError ? (
                <View className="gap-2.5">
                  <Text
                    style={{ color: palette.error }}
                    className="text-[13px] leading-[19px]"
                  >
                    {voiceError}
                  </Text>
                  <Pressable
                    onPress={() => fetchElevenLabs(savedKeys.elevenLabsKey)}
                    style={{ backgroundColor: palette.surfaceSecondary }}
                    className="self-start rounded-full px-3.5 py-1.5 active:opacity-75"
                  >
                    <Text
                      style={{ color: palette.ink }}
                      className="text-[12px] font-medium"
                    >
                      Retry
                    </Text>
                  </Pressable>
                </View>
              ) : (
                <>
                  <View className="flex-row items-baseline justify-between gap-2">
                    <Text
                      style={{ color: palette.ink }}
                      className="text-[15px] font-medium"
                    >
                      ElevenLabs credits
                    </Text>
                    <Text
                      style={{ color: palette.inkSecondary }}
                      className="text-[13px]"
                    >
                      {voiceUsage.remainingCharacters.toLocaleString()} of{" "}
                      {voiceUsage.characterLimit.toLocaleString()} left
                    </Text>
                  </View>

                  <View
                    style={{ backgroundColor: palette.surfaceSecondary }}
                    className="h-1.5 w-full overflow-hidden rounded-full"
                  >
                    <View
                      style={{
                        width: `${voiceUsedPct}%`,
                        backgroundColor: palette.accent,
                      }}
                      className="h-full rounded-full"
                    />
                  </View>

                  <Text
                    style={{ color: palette.inkSecondary }}
                    className="text-[13px] leading-[19px]"
                  >
                    {voiceUsage.characterCount.toLocaleString()} characters used ·{" "}
                    {voiceUsage.tier} plan
                    {voiceResetText ? ` · Resets ${voiceResetText}` : ""}
                  </Text>
                </>
              )}

              <KeyActionBar
                hasCustomKey={Boolean(savedKeys.elevenLabsKey)}
                label="Add your ElevenLabs API key"
                onAddOrEdit={() => openKeyModal("elevenlabs")}
                onRemove={() => handleRemoveKey("elevenlabs")}
                palette={palette}
              />
            </View>
          </View>

          {/* Groq Usage */}
          <View>
            <Text
              style={{ color: palette.inkSecondary }}
              className="mb-2 text-[11px] font-medium uppercase tracking-[0.5px]"
            >
              Groq usage
            </Text>

            <View
              style={{
                backgroundColor: palette.card,
                borderColor: palette.border,
              }}
              className="gap-3 rounded-[24px] border p-4"
            >
              {loadingGroq && !groqUsage ? (
                <View className="items-center py-2">
                  <LatticeLoader
                    status="working"
                    label="Loading Groq usage"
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
              ) : groqError ? (
                <View className="gap-2.5">
                  <Text
                    style={{ color: palette.error }}
                    className="text-[13px] leading-[19px]"
                  >
                    {groqError}
                  </Text>
                  <Pressable
                    onPress={() => fetchGroq(savedKeys.groqKey)}
                    style={{ backgroundColor: palette.surfaceSecondary }}
                    className="self-start rounded-full px-3.5 py-1.5 active:opacity-75"
                  >
                    <Text
                      style={{ color: palette.ink }}
                      className="text-[12px] font-medium"
                    >
                      Retry
                    </Text>
                  </Pressable>
                </View>
              ) : (
                <>
                  <View className="flex-row items-baseline justify-between gap-2">
                    <Text
                      style={{ color: palette.ink }}
                      className="text-[15px] font-medium"
                    >
                      Daily requests
                    </Text>
                    <Text
                      style={{ color: palette.inkSecondary }}
                      className="text-[13px]"
                    >
                      {groqUsage.remainingRequests.toLocaleString()} of{" "}
                      {groqUsage.limitRequests.toLocaleString()} left
                    </Text>
                  </View>

                  <View
                    style={{ backgroundColor: palette.surfaceSecondary }}
                    className="h-1.5 w-full overflow-hidden rounded-full"
                  >
                    <View
                      style={{
                        width: `${groqUsedPct}%`,
                        backgroundColor: palette.accent,
                      }}
                      className="h-full rounded-full"
                    />
                  </View>

                  <Text
                    style={{ color: palette.inkSecondary }}
                    className="text-[13px] leading-[19px]"
                  >
                    {groqUsage.remainingTokens.toLocaleString()} /{" "}
                    {groqUsage.limitTokens.toLocaleString()} tokens left ·{" "}
                    {groqUsage.model}
                    {groqUsage.resetRequests
                      ? ` · Resets in ${groqUsage.resetRequests}`
                      : ""}
                  </Text>
                </>
              )}

              <KeyActionBar
                hasCustomKey={Boolean(savedKeys.groqKey)}
                label="Add your Groq API key"
                onAddOrEdit={() => openKeyModal("groq")}
                onRemove={() => handleRemoveKey("groq")}
                palette={palette}
              />
            </View>
          </View>

          {/* Preferences (Appearance only: Hybrid / Light / Dark) */}
          <View>
            <Text
              style={{ color: palette.inkSecondary }}
              className="mb-2 text-[11px] font-medium uppercase tracking-[0.5px]"
            >
              Preferences
            </Text>

            <View
              style={{
                backgroundColor: palette.card,
                borderColor: palette.border,
              }}
              className="gap-3.5 rounded-[24px] border p-4"
            >
              <View className="flex-row items-center justify-between gap-3">
                <View className="flex-row items-center gap-3">
                  <Ionicons
                    name="options-outline"
                    size={18}
                    color={palette.inkSecondary}
                  />
                  <Text
                    style={{ color: palette.ink }}
                    className="text-[15px] font-medium"
                  >
                    Appearance
                  </Text>
                </View>
                <Text
                  style={{ color: palette.inkSecondary }}
                  className="text-[13px]"
                >
                  {MODE_LABELS[mode]}
                </Text>
              </View>

              <View
                style={{ backgroundColor: palette.surfaceSecondary }}
                className="flex-row rounded-2xl p-1"
              >
                {APPEARANCE_MODES.map((option) => {
                  const selected = mode === option;
                  return (
                    <Pressable
                      key={option}
                      onPress={() => setAppearance(option)}
                      accessibilityLabel={`Appearance ${MODE_LABELS[option]}`}
                      style={
                        selected
                          ? {
                              backgroundColor: palette.card,
                              borderColor: palette.border,
                            }
                          : undefined
                      }
                      className={`flex-1 items-center rounded-xl py-2 ${
                        selected ? "border" : ""
                      }`}
                    >
                      <Text
                        style={{
                          color: selected ? palette.ink : palette.inkSecondary,
                        }}
                        className={`text-[13px] ${
                          selected ? "font-semibold" : "font-medium"
                        }`}
                      >
                        {MODE_LABELS[option]}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </View>

          {/* Understated Log Out */}
          <Pressable
            onPress={() => setLogoutModalOpen(true)}
            accessibilityLabel="Log Out"
            style={{
              backgroundColor: palette.card,
              borderColor: palette.border,
            }}
            className="flex-row items-center justify-center gap-2 rounded-[24px] border px-4 py-3.5 active:opacity-75"
          >
            <Ionicons name="log-out-outline" size={18} color={palette.error} />
            <Text
              style={{ color: palette.error }}
              className="text-[13px] font-medium tracking-[0.2px]"
            >
              Log Out
            </Text>
          </Pressable>
        </ScrollView>
      </SafeAreaView>

      {/* Add / Edit API Key Modal */}
      <Modal
        visible={Boolean(keyProvider)}
        transparent
        statusBarTranslucent
        animationType="fade"
        onRequestClose={() => setKeyProvider(null)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          className="flex-1 items-center justify-center bg-black/50 px-6"
        >
          <View
            style={{
              backgroundColor: palette.card,
              borderColor: palette.border,
            }}
            className="w-full max-w-sm rounded-[24px] border p-6"
          >
            <Text
              style={{ color: palette.ink }}
              className="mb-1 text-[17px] font-semibold"
            >
              {modalMeta?.title}
            </Text>
            <Text
              style={{ color: palette.inkSecondary }}
              className="mb-4 text-[13px] leading-[19px]"
            >
              {modalMeta?.subtitle}
            </Text>

            <View
              style={{
                backgroundColor: palette.surface,
                borderColor: palette.border,
              }}
              className="mb-5 flex-row items-center rounded-2xl border px-3.5"
            >
              <TextInput
                value={keyInput}
                onChangeText={setKeyInput}
                placeholder={modalMeta?.placeholder}
                placeholderTextColor={palette.inkSecondary}
                secureTextEntry={hideKey}
                autoCapitalize="none"
                autoCorrect={false}
                style={{ color: palette.ink }}
                className="h-12 flex-1 text-[14px]"
              />
              <Pressable
                onPress={() => setHideKey((prev) => !prev)}
                hitSlop={8}
                className="p-1"
              >
                <Ionicons
                  name={hideKey ? "eye-outline" : "eye-off-outline"}
                  size={18}
                  color={palette.inkSecondary}
                />
              </Pressable>
            </View>

            <View className="flex-row gap-3">
              <Pressable
                onPress={() => setKeyProvider(null)}
                style={{ backgroundColor: palette.surfaceSecondary }}
                className="flex-1 items-center rounded-2xl py-3 active:opacity-80"
              >
                <Text
                  style={{ color: palette.ink }}
                  className="text-[13px] font-medium"
                >
                  Cancel
                </Text>
              </Pressable>

              <Pressable
                onPress={handleSaveKey}
                disabled={savingKey || !keyInput.trim()}
                style={{ backgroundColor: palette.primaryActionBg }}
                className="flex-1 items-center rounded-2xl py-3 active:opacity-85 disabled:opacity-45"
              >
                <Text
                  style={{ color: palette.primaryActionInk }}
                  className="text-[13px] font-medium"
                >
                  {savingKey ? "Saving..." : "Save Key"}
                </Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Log Out Confirmation Modal */}
      <Modal
        visible={logoutModalOpen}
        transparent
        statusBarTranslucent
        animationType="fade"
        onRequestClose={() => setLogoutModalOpen(false)}
      >
        <View className="flex-1 items-center justify-center bg-black/50 px-6">
          <View
            style={{
              backgroundColor: palette.card,
              borderColor: palette.border,
            }}
            className="w-full max-w-sm rounded-[24px] border p-6"
          >
            <Text
              style={{ color: palette.ink }}
              className="mb-2 text-[17px] font-semibold"
            >
              Log out of Aura?
            </Text>
            <Text
              style={{ color: palette.inkSecondary }}
              className="mb-6 text-[14px] leading-[20px]"
            >
              Your tasks, notes, and chat history stay saved to your account.
            </Text>

            <View className="flex-row gap-3">
              <Pressable
                onPress={() => setLogoutModalOpen(false)}
                style={{ backgroundColor: palette.surfaceSecondary }}
                className="flex-1 items-center rounded-2xl py-3 active:opacity-80"
              >
                <Text
                  style={{ color: palette.ink }}
                  className="text-[13px] font-medium"
                >
                  Cancel
                </Text>
              </Pressable>

              <Pressable
                onPress={async () => {
                  setLogoutModalOpen(false);
                  await logoutUser();
                }}
                style={{ backgroundColor: palette.error }}
                className="flex-1 items-center rounded-2xl py-3 active:opacity-85"
              >
                <Text className="text-[13px] font-medium text-white">
                  Log Out
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}
