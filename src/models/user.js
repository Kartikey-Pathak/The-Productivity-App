import mongoose from "mongoose";

// Individual chat message inside a user's chat session
const chatMessageSchema = new mongoose.Schema(
  {
    role: {
      type: String,
      enum: ["user", "assistant"],
      required: true,
    },
    text: {
      type: String,
      required: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false },
);

// Chat conversation entry for chat history per user
const chatSessionSchema = new mongoose.Schema({
  title: {
    type: String,
    default: "New Chat",
    trim: true,
  },
  messages: {
    type: [chatMessageSchema],
    default: [],
  },
  updatedAt: {
    type: Date,
    default: Date.now,
  },
});

// Per-user to-do item
const todoSchema = new mongoose.Schema({
  text: {
    type: String,
    required: true,
    trim: true,
  },
  done: {
    type: Boolean,
    default: false,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

// Per-user note item
const myNoteSchema = new mongoose.Schema({
  title: {
    type: String,
    default: "Untitled Note",
    trim: true,
  },
  body: {
    type: String,
    default: "",
  },
  updatedAt: {
    type: Date,
    default: Date.now,
  },
});

// Voice talking rate limit structure (actual limits can be configured later)
const voiceRateLimitSchema = new mongoose.Schema(
  {
    dailyLimitSeconds: {
      type: Number,
      default: null,
    },
    usedSecondsToday: {
      type: Number,
      default: 0,
    },
    windowStartedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false },
);

const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      default: null,
    },
    googleId: {
      type: String,
      default: null,
    },
    avatar: {
      type: String,
      default: null,
    },
    chats: {
      type: [chatSessionSchema],
      default: [],
    },
    voiceRateLimit: {
      type: voiceRateLimitSchema,
      default: () => ({}),
    },
    todos: {
      type: [todoSchema],
      default: [],
    },
    myNotes: {
      type: [myNoteSchema],
      default: [],
    },
  },
  { timestamps: true },
);

export const User = mongoose.models.User || mongoose.model("User", userSchema);

export function toPublicUser(user) {
  return {
    id: String(user._id),
    username: user.username,
    email: user.email,
    avatar: user.avatar || null,
    voiceRateLimit: user.voiceRateLimit || {
      dailyLimitSeconds: null,
      usedSecondsToday: 0,
    },
    chats: Array.isArray(user.chats) ? user.chats : [],
    todos: Array.isArray(user.todos) ? user.todos : [],
    myNotes: Array.isArray(user.myNotes) ? user.myNotes : [],
  };
}
