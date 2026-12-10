import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useIsFocused, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  LayoutAnimation,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  UIManager,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { GradientOrb } from "@/components/ui/gradient-orb";
import LatticeLoader from "@/components/ui/lattice-loader";
import { useSessionUser } from "@/hooks/use-session";
import {
  addUserNote,
  deleteUserNote,
  getCachedNotes,
  loadUserNotes,
} from "@/lib/notes-client";
import { addUserTodo, deleteUserTodo, getCachedTodos, loadUserTodos, toggleUserTodo } from "@/lib/todo-client";
import { useAppearance } from "@/lib/theme-preference";

if (
  Platform.OS === "android" &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

function animateLayout() {
  LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
}

function getTimeGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function formatNoteDate(dateValue) {
  if (!dateValue) return "Saved note";
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return "Saved note";
  return date.toLocaleDateString([], {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function TopSheetModal({
  visible,
  anim,
  topInset,
  title,
  subtitle,
  onClose,
  children,
}) {
  const { palette } = useAppearance();
  const translateY = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [-340, 0],
  });

  const backdropOpacity = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 0.5],
  });

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View className="flex-1 justify-start">
        <Animated.View
          style={{
            position: "absolute",
            inset: 0,
            backgroundColor: "#171819",
            opacity: backdropOpacity,
          }}
        >
          <Pressable
            onPress={onClose}
            accessibilityLabel="Close dialog backdrop"
            style={{ flex: 1 }}
          />
        </Animated.View>

        <Animated.View
          style={{
            width: "100%",
            maxWidth: 430,
            alignSelf: "center",
            backgroundColor: palette.card,
            borderBottomLeftRadius: 32,
            borderBottomRightRadius: 32,
            borderBottomWidth: 1,
            borderColor: palette.border,
            paddingHorizontal: 24,
            paddingBottom: 20,
            paddingTop: Math.max(topInset, 16) + 14,
            opacity: anim,
            transform: [{ translateY }],
          }}
        >
          <View className="mb-4 flex-row items-start justify-between gap-4">
            <View className="flex-1">
              <Text
                numberOfLines={2}
                style={{ color: palette.ink }}
                className="text-[20px] font-medium"
              >
                {title}
              </Text>
              {subtitle ? (
                <Text
                  style={{ color: palette.inkSecondary }}
                  className="mt-0.5 text-[13px]"
                >
                  {subtitle}
                </Text>
              ) : null}
            </View>

            <Pressable
              onPress={onClose}
              accessibilityLabel="Close dialog"
              hitSlop={8}
              style={{ backgroundColor: palette.surfaceSecondary }}
              className="h-8 w-8 shrink-0 items-center justify-center rounded-full active:opacity-75"
            >
              <Ionicons name="close" size={18} color={palette.inkSecondary} />
            </Pressable>
          </View>

          {children}

          <View
            style={{ backgroundColor: palette.border }}
            className="mt-5 h-1 w-10 self-center rounded-full"
          />
        </Animated.View>
      </View>
    </Modal>
  );
}

export default function HomeScreen() {
  const router = useRouter();
  const isFocused = useIsFocused();
  const insets = useSafeAreaInsets();
  const { height: screenHeight } = useWindowDimensions();
  const user = useSessionUser();
  const { palette } = useAppearance();
  const taskInputRef = useRef(null);
  const noteTitleRef = useRef(null);

  const [todos, setTodos] = useState(null);
  const [loadingTodos, setLoadingTodos] = useState(true);
  const [todoInput, setTodoInput] = useState("");
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [todoError, setTodoError] = useState("");

  const [notes, setNotes] = useState(null);
  const [loadingNotes, setLoadingNotes] = useState(true);
  const [noteTitle, setNoteTitle] = useState("");
  const [noteBody, setNoteBody] = useState("");
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [selectedNote, setSelectedNote] = useState(null);
  const [noteError, setNoteError] = useState("");

  const [heroAnim] = useState(() => new Animated.Value(0));
  const [taskModalAnim] = useState(() => new Animated.Value(0));
  const [noteModalAnim] = useState(() => new Animated.Value(0));
  const [viewModalAnim] = useState(() => new Animated.Value(0));

  const visibleTodos = todos ?? user?.todos ?? [];
  const totalCount = visibleTodos.length;
  const doneCount = visibleTodos.filter((item) => item.done).length;
  const progressPct =
    totalCount === 0 ? 0 : Math.round((doneCount / totalCount) * 100);

  const visibleNotes = notes ?? user?.myNotes ?? [];
  const orderedNotes = [...visibleNotes].reverse();

  const displayName = user?.username?.trim() || "there";
  const avatarInitial = displayName.charAt(0).toUpperCase();

  useFocusEffect(
    useCallback(() => {
      let active = true;

      // Local-first SWR: load cached tasks & notes immediately, then sync fresh state from MongoDB
      getCachedTodos().then((cached) => {
        if (active && cached) {
          setTodos(cached);
          setLoadingTodos(false);
        }
      });

      loadUserTodos()
        .then((list) => {
          if (active) setTodos(list);
        })
        .catch(() => {})
        .finally(() => {
          if (active) setLoadingTodos(false);
        });

      getCachedNotes().then((cached) => {
        if (active && cached) {
          setNotes(cached);
          setLoadingNotes(false);
        }
      });

      loadUserNotes()
        .then((list) => {
          if (active) setNotes(list);
        })
        .catch(() => {})
        .finally(() => {
          if (active) setLoadingNotes(false);
        });

      return () => {
        active = false;
      };
    }, []),
  );

  useEffect(() => {
    if (!isFocused) return;

    heroAnim.setValue(0);
    const anim = Animated.timing(heroAnim, {
      toValue: 1,
      duration: 360,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [isFocused, heroAnim]);

  useEffect(() => {
    if (!addModalOpen) return;

    taskModalAnim.setValue(0);
    const anim = Animated.timing(taskModalAnim, {
      toValue: 1,
      duration: 320,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [addModalOpen, taskModalAnim]);

  useEffect(() => {
    if (!noteModalOpen) return;

    noteModalAnim.setValue(0);
    const anim = Animated.timing(noteModalAnim, {
      toValue: 1,
      duration: 320,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [noteModalOpen, noteModalAnim]);

  useEffect(() => {
    if (!selectedNote) return;

    viewModalAnim.setValue(0);
    const anim = Animated.timing(viewModalAnim, {
      toValue: 1,
      duration: 320,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [selectedNote, viewModalAnim]);

  const openAddModal = () => {
    setTodoInput("");
    setTodoError("");
    setAddModalOpen(true);
    setTimeout(() => taskInputRef.current?.focus(), 140);
  };

  const closeAddModal = () => {
    Animated.timing(taskModalAnim, {
      toValue: 0,
      duration: 220,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) setAddModalOpen(false);
    });
  };

  const openNoteModal = () => {
    setNoteTitle("");
    setNoteBody("");
    setNoteError("");
    setNoteModalOpen(true);
    setTimeout(() => noteTitleRef.current?.focus(), 140);
  };

  const closeNoteModal = () => {
    Animated.timing(noteModalAnim, {
      toValue: 0,
      duration: 220,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) setNoteModalOpen(false);
    });
  };

  const closeViewModal = () => {
    Animated.timing(viewModalAnim, {
      toValue: 0,
      duration: 220,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) setSelectedNote(null);
    });
  };

  const handleAddTodo = async () => {
    const clean = todoInput.trim();
    if (!clean) return;

    const previous = visibleTodos;
    const tempId = `temp-${Date.now()}`;

    setTodoError("");
    setTodoInput("");
    closeAddModal();
    animateLayout();
    setTodos([...previous, { _id: tempId, text: clean, done: false }]);

    try {
      const updated = await addUserTodo(clean);
      setTodos(updated);
    } catch (err) {
      animateLayout();
      setTodos(previous);
      setTodoError(err?.message || "Could not save task.");
    }
  };

  const handleToggleTodo = async (item) => {
    const id = String(item._id);
    if (id.startsWith("temp-")) return;

    const previous = visibleTodos;
    const nextDone = !item.done;

    setTodoError("");
    setTodos(
      previous.map((t) => (String(t._id) === id ? { ...t, done: nextDone } : t)),
    );

    try {
      const updated = await toggleUserTodo(id, nextDone);
      setTodos(updated);
    } catch (err) {
      setTodos(previous);
      setTodoError(err?.message || "Could not update task.");
    }
  };

  const handleDeleteTodo = async (todoId) => {
    const id = String(todoId);
    if (id.startsWith("temp-")) return;

    const previous = visibleTodos;
    setTodoError("");
    animateLayout();
    setTodos(previous.filter((t) => String(t._id) !== id));

    try {
      const updated = await deleteUserTodo(id);
      setTodos(updated);
    } catch (err) {
      animateLayout();
      setTodos(previous);
      setTodoError(err?.message || "Could not delete task.");
    }
  };

  const handleAddNote = async () => {
    const cleanTitle = noteTitle.trim();
    const cleanBody = noteBody.trim();
    if (!cleanTitle && !cleanBody) return;

    const previous = visibleNotes;
    const tempId = `temp-note-${Date.now()}`;

    setNoteError("");
    setNoteTitle("");
    setNoteBody("");
    closeNoteModal();
    animateLayout();
    setNotes([
      ...previous,
      {
        _id: tempId,
        title: cleanTitle || "Untitled Note",
        body: cleanBody,
        updatedAt: new Date().toISOString(),
      },
    ]);

    try {
      const updated = await addUserNote({
        title: cleanTitle,
        body: cleanBody,
      });
      setNotes(updated);
    } catch (err) {
      animateLayout();
      setNotes(previous);
      setNoteError(err?.message || "Could not save note.");
    }
  };

  const handleDeleteNote = async (noteId) => {
    const id = String(noteId);
    if (id.startsWith("temp-")) return;

    const previous = visibleNotes;
    setNoteError("");
    if (selectedNote && String(selectedNote._id) === id) {
      closeViewModal();
    }
    animateLayout();
    setNotes(previous.filter((n) => String(n._id) !== id));

    try {
      const updated = await deleteUserNote(id);
      setNotes(updated);
    } catch (err) {
      animateLayout();
      setNotes(previous);
      setNoteError(err?.message || "Could not delete note.");
    }
  };

  const extraTop = 220;
  const heroTranslateY = heroAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-180, 0],
  });

  const modalScrollMaxHeight = Math.round(screenHeight * 0.42);
  const bottomSpace =
    Math.max(insets.bottom, 20) + (Platform.OS === "ios" ? 24 : 92);

  return (
    <View style={{ flex: 1, backgroundColor: palette.surface }}>
      {isFocused ? <StatusBar style={palette.heroStatusBar} /> : null}

      {/* Keep top edge matching hero card even during hero entrance or scroll bounce */}
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: insets.top + 36,
          backgroundColor: palette.heroBg,
        }}
      />

      <ScrollView
        contentContainerStyle={{ paddingBottom: bottomSpace }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Hero Section */}
        <Animated.View
          style={{
            width: "100%",
            maxWidth: 430,
            alignSelf: "center",
            overflow: "hidden",
            backgroundColor: palette.heroBg,
            borderBottomWidth: palette.mode === "light" ? 1 : 0,
            borderColor: palette.heroBorder,
            borderBottomLeftRadius: 36,
            borderBottomRightRadius: 36,
            paddingHorizontal: 20,
            paddingBottom: 28,
            marginTop: -extraTop,
            paddingTop: extraTop + Math.max(insets.top, 16) + 8,
            transform: [{ translateY: heroTranslateY }],
          }}
        >
          {/* Top Bar */}
          <View className="mb-4 flex-row items-center gap-3">
            <View
              style={{
                backgroundColor: palette.heroElevated,
                borderColor: palette.heroBorder,
              }}
              className="h-10 w-10 shrink-0 items-center justify-center rounded-full border"
            >
              <Text
                style={{ color: palette.heroInk }}
                className="text-[15px] font-semibold"
              >
                {avatarInitial}
              </Text>
            </View>
            <View className="min-w-0 flex-1">
              <Text
                numberOfLines={1}
                style={{ color: palette.heroInk }}
                className="text-[17px] font-medium"
              >
                {getTimeGreeting()}, {displayName}.
              </Text>
              <Text
                numberOfLines={1}
                style={{ color: palette.heroInkSecondary }}
                className="text-[13px]"
              >
                What would you like to accomplish today?
              </Text>
            </View>
          </View>

          {/* AI Assistant Hero with larger pre-made GradientOrb */}
          <View className="items-center pt-1">
            <Text
              style={{ color: palette.heroInkSecondary }}
              className="mb-2 text-[11px] font-medium uppercase tracking-[0.8px]"
            >
              YOUR AI ASSISTANT
            </Text>

            <View className="mb-3 h-48 w-48 items-center justify-center">
              <GradientOrb
                paused={
                  !isFocused ||
                  addModalOpen ||
                  noteModalOpen ||
                  Boolean(selectedNote)
                }
                config={{
                  background: "transparent",
                  rotationSpeed: 0.42,
                }}
              />
            </View>

            <Text
              style={{ color: palette.heroInk }}
              className="mb-1.5 text-center text-[28px] font-semibold leading-[34px] tracking-tight"
            >
              Ready when you are.
            </Text>
            <Text
              style={{ color: palette.heroInkSecondary }}
              className="mb-6 max-w-[270px] text-center text-[13px] leading-[19px]"
            >
              Talk to your assistant or start a conversation.
            </Text>

            {/* Dual Primary Actions */}
            <View className="w-full flex-row gap-3">
              <Pressable
                onPress={() => router.push("/ai")}
                accessibilityLabel="Start Voice"
                style={{ backgroundColor: palette.heroButtonBg }}
                className="flex-1 flex-row items-center justify-center gap-2 rounded-full px-4 py-3 active:opacity-90"
              >
                <Ionicons name="mic" size={18} color={palette.heroButtonInk} />
                <Text
                  style={{ color: palette.heroButtonInk }}
                  className="text-[12px] font-medium tracking-[0.2px]"
                >
                  Start Voice
                </Text>
              </Pressable>

              <Pressable
                onPress={() => router.navigate("/(tabs)/chats")}
                accessibilityLabel="Open Chat"
                style={{
                  backgroundColor: palette.heroElevated,
                  borderColor: palette.heroBorder,
                }}
                className="flex-1 flex-row items-center justify-center gap-2 rounded-full border px-4 py-3 active:opacity-80"
              >
                <Ionicons name="chatbubble" size={16} color={palette.heroInk} />
                <Text
                  style={{ color: palette.heroInk }}
                  className="text-[12px] font-medium tracking-[0.2px]"
                >
                  Open Chat
                </Text>
              </Pressable>
            </View>
          </View>
        </Animated.View>

        {/* Productivity Canvas */}
        <View className="w-full max-w-[430px] gap-7 self-center px-5 pt-6">
          {/* Your day (To-Do) */}
          <View>
            <View className="mb-3 flex-row items-center justify-between gap-2">
              <View className="flex-row items-baseline gap-2.5">
                <Text
                  style={{ color: palette.ink }}
                  className="text-[20px] font-medium tracking-tight"
                >
                  Your day
                </Text>
                {loadingTodos && visibleTodos.length > 0 ? (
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
                ) : (
                  <Text
                    style={{ color: palette.inkSecondary }}
                    className="text-[13px]"
                  >
                    {doneCount} of {totalCount} completed
                  </Text>
                )}
              </View>

              <Pressable
                onPress={openAddModal}
                accessibilityLabel="New task"
                style={{ backgroundColor: palette.surfaceSecondary }}
                className="flex-row items-center gap-1 rounded-full px-3 py-1.5 active:opacity-75"
              >
                <Ionicons name="add" size={16} color={palette.ink} />
                <Text
                  style={{ color: palette.ink }}
                  className="text-[12px] font-medium"
                >
                  New task
                </Text>
              </Pressable>
            </View>

            {/* Minimal Progress Bar */}
            <View
              style={{ backgroundColor: palette.surfaceSecondary }}
              className="mb-4 h-1.5 w-full overflow-hidden rounded-full"
            >
              <View
                style={{
                  width: `${progressPct}%`,
                  backgroundColor: palette.accent,
                }}
                className="h-full rounded-full"
              />
            </View>

            {todoError ? (
              <Text
                style={{ color: palette.error }}
                className="mb-2 text-[12px]"
              >
                {todoError}
              </Text>
            ) : null}

            {/* Clean Task List Card */}
            <View
              style={{
                backgroundColor: palette.card,
                borderColor: palette.border,
              }}
              className="rounded-[24px] border px-4"
            >
              {loadingTodos && visibleTodos.length === 0 ? (
                <View className="items-center py-6">
                  <LatticeLoader
                    status="working"
                    label="Loading tasks"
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
              ) : visibleTodos.length === 0 ? (
                <Pressable onPress={openAddModal} className="py-5">
                  <Text
                    style={{ color: palette.inkSecondary }}
                    className="text-center text-[13px]"
                  >
                    No tasks yet. Tap &quot;New task&quot; or ask AI to remind you.
                  </Text>
                </Pressable>
              ) : (
                visibleTodos.map((item, idx) => (
                  <View
                    key={String(item._id)}
                    style={
                      idx < visibleTodos.length - 1
                        ? {
                            borderBottomWidth: 1,
                            borderBottomColor: palette.border,
                          }
                        : undefined
                    }
                    className="flex-row items-center justify-between gap-3 py-3.5"
                  >
                    <Pressable
                      onPress={() => handleToggleTodo(item)}
                      hitSlop={6}
                      className="min-w-0 flex-1 flex-row items-center gap-3"
                    >
                      <View
                        style={{
                          borderColor: item.done
                            ? palette.primaryActionBg
                            : palette.inkSecondary,
                          backgroundColor: item.done
                            ? palette.primaryActionBg
                            : "transparent",
                        }}
                        className="h-5 w-5 shrink-0 items-center justify-center rounded-full border"
                      >
                        {item.done ? (
                          <Ionicons
                            name="checkmark"
                            size={13}
                            color={palette.primaryActionInk}
                          />
                        ) : null}
                      </View>
                      <Text
                        numberOfLines={2}
                        style={{
                          color: item.done ? palette.inkSecondary : palette.ink,
                        }}
                        className={`flex-1 text-[15px] leading-[22px] ${
                          item.done ? "line-through" : ""
                        }`}
                      >
                        {item.text}
                      </Text>
                    </Pressable>

                    <Pressable
                      onPress={() => handleDeleteTodo(item._id)}
                      accessibilityLabel={`Delete ${item.text}`}
                      hitSlop={8}
                      className="shrink-0 p-1 active:opacity-60"
                    >
                      <Ionicons
                        name="close"
                        size={18}
                        color={palette.inkSecondary}
                      />
                    </Pressable>
                  </View>
                ))
              )}
            </View>
          </View>

          {/* Notes Section */}
          <View>
            <View className="mb-3 flex-row items-center justify-between gap-2">
              <View className="flex-row items-baseline gap-2.5">
                <Text
                  style={{ color: palette.ink }}
                  className="text-[20px] font-medium tracking-tight"
                >
                  Your notes
                </Text>
                <Text
                  style={{ color: palette.inkSecondary }}
                  className="text-[13px]"
                >
                  {orderedNotes.length}{" "}
                  {orderedNotes.length === 1 ? "note" : "notes"}
                </Text>
              </View>

              <Pressable
                onPress={openNoteModal}
                accessibilityLabel="New note"
                style={{ backgroundColor: palette.surfaceSecondary }}
                className="flex-row items-center gap-1 rounded-full px-3 py-1.5 active:opacity-75"
              >
                <Ionicons name="add" size={16} color={palette.ink} />
                <Text
                  style={{ color: palette.ink }}
                  className="text-[12px] font-medium"
                >
                  New note
                </Text>
              </Pressable>
            </View>

            {noteError ? (
              <Text
                style={{ color: palette.error }}
                className="mb-2 text-[12px]"
              >
                {noteError}
              </Text>
            ) : null}

            <View
              style={{
                backgroundColor: palette.card,
                borderColor: palette.border,
              }}
              className="rounded-[24px] border px-4"
            >
              {loadingNotes && orderedNotes.length === 0 ? (
                <View className="items-center py-6">
                  <LatticeLoader
                    status="working"
                    label="Loading notes"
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
              ) : orderedNotes.length === 0 ? (
                <Pressable onPress={openNoteModal} className="py-5">
                  <Text
                    style={{ color: palette.inkSecondary }}
                    className="text-center text-[13px]"
                  >
                    No notes yet. Tap &quot;New note&quot; to save an idea.
                  </Text>
                </Pressable>
              ) : (
                orderedNotes.map((note, idx) => (
                  <View
                    key={String(note._id)}
                    style={
                      idx < orderedNotes.length - 1
                        ? {
                            borderBottomWidth: 1,
                            borderBottomColor: palette.border,
                          }
                        : undefined
                    }
                    className="flex-row items-start justify-between gap-3 py-3.5"
                  >
                    <Pressable
                      onPress={() => setSelectedNote(note)}
                      accessibilityLabel={`Open ${note.title || "note"}`}
                      className="min-w-0 flex-1 active:opacity-70"
                    >
                      <Text
                        numberOfLines={1}
                        style={{ color: palette.ink }}
                        className="text-[16px] font-medium"
                      >
                        {note.title || "Untitled Note"}
                      </Text>
                      {note.body ? (
                        <Text
                          numberOfLines={2}
                          style={{ color: palette.inkSecondary }}
                          className="mt-1 text-[14px] leading-[20px]"
                        >
                          {note.body}
                        </Text>
                      ) : null}
                    </Pressable>

                    <Pressable
                      onPress={() => handleDeleteNote(note._id)}
                      accessibilityLabel={`Delete ${note.title || "note"}`}
                      hitSlop={8}
                      className="shrink-0 p-1 active:opacity-60"
                    >
                      <Ionicons
                        name="close"
                        size={18}
                        color={palette.inkSecondary}
                      />
                    </Pressable>
                  </View>
                ))
              )}
            </View>
          </View>
        </View>
      </ScrollView>

      {/* New Task Top Modal */}
      <TopSheetModal
        visible={addModalOpen}
        anim={taskModalAnim}
        topInset={insets.top}
        title="New task"
        subtitle="Add a task to your day."
        onClose={closeAddModal}
      >
        <View className="mb-5">
          <Text
            style={{ color: palette.ink }}
            className="mb-1.5 text-[12px] font-medium tracking-[0.2px]"
          >
            Task
          </Text>
          <TextInput
            ref={taskInputRef}
            value={todoInput}
            onChangeText={setTodoInput}
            placeholder="e.g., Do Homework"
            placeholderTextColor={palette.inkSecondary}
            onSubmitEditing={handleAddTodo}
            returnKeyType="done"
            style={{
              backgroundColor: palette.surface,
              borderColor: palette.border,
              color: palette.ink,
            }}
            className="h-12 w-full rounded-2xl border px-4 text-[15px]"
          />
        </View>

        <View className="flex-row gap-3">
          <Pressable
            onPress={closeAddModal}
            style={{ backgroundColor: palette.surfaceSecondary }}
            className="flex-1 items-center justify-center rounded-2xl py-3.5 active:opacity-80"
          >
            <Text
              style={{ color: palette.ink }}
              className="text-[12px] font-medium"
            >
              Cancel
            </Text>
          </Pressable>

          <Pressable
            onPress={handleAddTodo}
            disabled={!todoInput.trim()}
            style={{ backgroundColor: palette.primaryActionBg }}
            className="flex-1 items-center justify-center rounded-2xl py-3.5 active:opacity-90 disabled:opacity-45"
          >
            <Text
              style={{ color: palette.primaryActionInk }}
              className="text-[12px] font-medium"
            >
              Add Task
            </Text>
          </Pressable>
        </View>
      </TopSheetModal>

      {/* New Note Top Modal (ScrollView keeps modal height fixed while typing) */}
      <TopSheetModal
        visible={noteModalOpen}
        anim={noteModalAnim}
        topInset={insets.top}
        title="New note"
        subtitle="Save a note with title and details."
        onClose={closeNoteModal}
      >
        <ScrollView
          style={{ maxHeight: modalScrollMaxHeight }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View className="mb-4">
            <Text
              style={{ color: palette.ink }}
              className="mb-1.5 text-[12px] font-medium tracking-[0.2px]"
            >
              Title
            </Text>
            <TextInput
              ref={noteTitleRef}
              value={noteTitle}
              onChangeText={setNoteTitle}
              placeholder="e.g., Sprint Ideas"
              placeholderTextColor={palette.inkSecondary}
              returnKeyType="next"
              style={{
                backgroundColor: palette.surface,
                borderColor: palette.border,
                color: palette.ink,
              }}
              className="h-12 w-full rounded-2xl border px-4 text-[15px]"
            />
          </View>

          <View className="mb-5">
            <Text
              style={{ color: palette.ink }}
              className="mb-1.5 text-[12px] font-medium tracking-[0.2px]"
            >
              Notes
            </Text>
            <TextInput
              value={noteBody}
              onChangeText={setNoteBody}
              placeholder="Write your note..."
              placeholderTextColor={palette.inkSecondary}
              multiline
              scrollEnabled
              style={{
                height: 124,
                textAlignVertical: "top",
                backgroundColor: palette.surface,
                borderColor: palette.border,
                color: palette.ink,
              }}
              className="w-full rounded-2xl border px-4 py-3 text-[15px]"
            />
          </View>
        </ScrollView>

        <View className="flex-row gap-3 pt-1">
          <Pressable
            onPress={closeNoteModal}
            style={{ backgroundColor: palette.surfaceSecondary }}
            className="flex-1 items-center justify-center rounded-2xl py-3.5 active:opacity-80"
          >
            <Text
              style={{ color: palette.ink }}
              className="text-[12px] font-medium"
            >
              Cancel
            </Text>
          </Pressable>

          <Pressable
            onPress={handleAddNote}
            disabled={!noteTitle.trim() && !noteBody.trim()}
            style={{ backgroundColor: palette.primaryActionBg }}
            className="flex-1 items-center justify-center rounded-2xl py-3.5 active:opacity-90 disabled:opacity-45"
          >
            <Text
              style={{ color: palette.primaryActionInk }}
              className="text-[12px] font-medium"
            >
              Save Note
            </Text>
          </Pressable>
        </View>
      </TopSheetModal>

      {/* Read Note Top Modal */}
      <TopSheetModal
        visible={Boolean(selectedNote)}
        anim={viewModalAnim}
        topInset={insets.top}
        title={selectedNote?.title || "Untitled Note"}
        subtitle={formatNoteDate(selectedNote?.updatedAt)}
        onClose={closeViewModal}
      >
        <ScrollView
          style={{
            maxHeight: modalScrollMaxHeight,
            backgroundColor: palette.surface,
            borderColor: palette.border,
          }}
          showsVerticalScrollIndicator
          className="mb-5 rounded-2xl border p-4"
        >
          <Text
            style={{ color: palette.ink }}
            className="text-[15px] leading-[22px]"
          >
            {selectedNote?.body || "No additional notes."}
          </Text>
        </ScrollView>

        <View className="flex-row gap-3">
          <Pressable
            onPress={() =>
              selectedNote && handleDeleteNote(selectedNote._id)
            }
            disabled={
              !selectedNote || String(selectedNote._id).startsWith("temp-")
            }
            style={{
              backgroundColor: palette.isDark ? "#332224" : "#F5E8E8",
            }}
            className="flex-1 flex-row items-center justify-center gap-1.5 rounded-2xl py-3.5 active:opacity-80 disabled:opacity-45"
          >
            <Ionicons name="trash-outline" size={16} color={palette.error} />
            <Text
              style={{ color: palette.error }}
              className="text-[12px] font-medium"
            >
              Delete
            </Text>
          </Pressable>

          <Pressable
            onPress={closeViewModal}
            style={{ backgroundColor: palette.primaryActionBg }}
            className="flex-1 items-center justify-center rounded-2xl py-3.5 active:opacity-90"
          >
            <Text
              style={{ color: palette.primaryActionInk }}
              className="text-[12px] font-medium"
            >
              Close
            </Text>
          </Pressable>
        </View>
      </TopSheetModal>
    </View>
  );
}
