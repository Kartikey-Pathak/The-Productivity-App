# Aura — AI Productivity Assistant

An Expo / React Native mobile & web productivity assistant built with **Expo Router**, **NativeWind v5**, **Three.js / React Three Fiber** (`GradientOrb`), **MongoDB**, **Groq** (LLM + Whisper STT), and **ElevenLabs** TTS (with `expo-speech` fallback).

---

## Tech Stack

- **App & Navigation:** Expo (`~58.1.1`), React Native (`0.88.1`), Expo Router (`src/app/`)
- **Styling & UI:** NativeWind v5 (`global.css`), `expo-blur`, `expo-glass-effect`, `react-native-gesture-handler`, custom `LatticeLoader`
- **3D Orbiz Shader:** `@react-three/fiber` + `three` (`src/components/ui/gradient-orb*.tsx`)
- **Backend & Auth:** Expo Router API Routes (`+api.ts` / `+api.js`), MongoDB + Mongoose (`src/models/user.js`), JWT (`7d` session stored in `expo-secure-store`), Google OAuth
- **AI & Speech:**
  - Chat & Tool Calling: Groq (`openai/gpt-oss-20b`)
  - Speech-to-Text: Groq Whisper (`whisper-large-v3-turbo`)
  - Text-to-Speech: ElevenLabs (`eleven_flash_v2_5`) with automatic `expo-speech` fallback

---

## How the App Works (Simple Flow)

### 1. Welcome & Authentication (`/`, `/sign-in`, `/sign-up`)
- **Welcome (`src/app/index.tsx`):** Displays the animated 3D Orbiz shader and routes to Sign Up or Sign In.
- **Sign In / Sign Up (`src/app/sign-in.js`, `src/app/sign-up.js`):**
  - Supports **Email + Password** (`bcryptjs` + 7-day JWT) and **Google OAuth** (`useGoogleAuth` -> `/api/auth/google`).
  - Wrong passwords highlight the input red, trigger a horizontal shake animation, and clear the password field.
  - Session tokens are stored securely on-device via `expo-secure-store` (`localStorage` on web), and guarded routes in `src/app/_layout.tsx` automatically switch between auth screens and `(tabs)`.

### 2. Home Dashboard (`src/app/(tabs)/home.js`)
- **AI Hero Card:** Greeting + animated `GradientOrb` (automatically paused when switching tabs, opening modals, or backgrounding the app to save battery/GPU).
  - **Start Voice** jumps straight into the **Chats** tab and activates Orbiz voice listening.
  - **Open Chat** opens the **Chats** tab for text messaging.
- **Your Day (To-Do List):**
  - **Local-First Sync:** Reads cached tasks immediately from local storage (`src/lib/local-cache.js` + `src/lib/todo-client.js`), then syncs fresh state from MongoDB (`/api/todos`).
  - Add, check/uncheck, or delete tasks with optimistic UI updates and `LatticeLoader` sync indicators.
- **Your Notes:**
  - Cached locally + synced with MongoDB (`/api/notes`).
  - Tap **New note** to write a title + body inside a fixed-height scrollable sheet, or tap any note to read or delete it.

### 3. AI Chat & Voice Assistant (`src/app/(tabs)/chats.js`)
- **Text Chat (`/api/chats`):**
  - Sends conversation history to Groq using a structured HTML prompt (`AGENT_CONFIG.chatSystemPrompt` in `src/constants/agent.ts`).
  - `FormattedChatReply` (`src/components/ui/chat-ui.js`) renders `<h1>`, `<h2>`, `<p>`, `<ul>`/`<ol>`/`<li>`, `<strong>`, `<code>`, `<pre>`, and `<br>` directly inside nested React Native `<Text>` elements (without wrapping replies in a card box).
  - Conversations are saved to MongoDB under `user.chats`.
- **Voice Talking Mode (`useVoiceAgent` in `src/hooks/use-voice-agent.ts`):**
  1. **Listen:** Records microphone input (`expo-audio`) using real-time Voice Activity Detection (VAD) metering to detect speech onset and end-of-utterance silence automatically.
  2. **Transcribe:** Sends recorded audio to `/api/transcribe` (Groq Whisper).
  3. **Think:** Sends transcript + conversation history to `/api/chat` (Groq LLM) and saves the turn to your active chat history.
  4. **Speak:** Sends the reply to `/api/speak` (ElevenLabs) and plays the MP3 via `expo-audio` (falling back to `expo-speech` if ElevenLabs fails or hits quota), then automatically resumes listening.
- **AI To-Do & Note Creation (`src/lib/ai-todos.ts`):**
  - Both Text Chat (`/api/chats`) and Voice AI (`/api/chat`) expose Groq native tools (`add_todo` and `add_note`).
  - Saying things like *"Add a reminder to do Homework"* or *"Start taking notes"* guides you to provide a title and note content, saves them directly to `user.todos` / `user.myNotes` in MongoDB, and updates Home the next time Home focuses.
- **Conversations Drawer (`ChatHistoryModal`):**
  - Swipe right from the left edge (or tap the menu button) to slide open **Conversations** over a `BlurView` backdrop; swipe left anywhere on the screen to close.
  - Groups chats into **Today**, **Yesterday**, **Previous 7 days**, and **Earlier**, with search, active chat badge, delete, and `LatticeLoader`.

### 4. Settings (`src/app/(tabs)/settings.js`)
- **Profile Card:** Shows your avatar (Google profile picture or initial fallback), name, and email.
- **Voice Usage (ElevenLabs):** Fetches `/api/voice-usage` (`GET https://api.elevenlabs.io/v1/user/subscription`) to display remaining character credits, plan tier, and reset date.
- **Groq Usage:** Fetches `/api/groq-usage` to read live rate-limit headers (`x-ratelimit-*`) showing remaining daily requests, token window, model, and reset timer.
- **Bring Your Own API Keys (`src/lib/api-keys-client.js`):**
  - Add, update, or remove your own **ElevenLabs** or **Groq** API keys directly in Settings.
  - Keys are stored safely on-device via `expo-secure-store` (never written to MongoDB) and forwarded per request via `x-elevenlabs-key` and `x-groq-key` headers.
- **Appearance (`src/lib/theme-preference.js`):** Switch cleanly between **Hybrid** (dark hero + light workspace), **Light**, and **Dark** themes across all tabs and modals.
- **Log Out:** Clears local auth/session caches and returns to the Welcome screen.

---

## Project Structure & Routes

```text
src/
├── app/
│   ├── _layout.tsx                 # Auth-guarded root Stack navigator
│   ├── index.tsx                   # Welcome screen with GradientOrb
│   ├── sign-in.js                  # Email/password & Google Sign In
│   ├── sign-up.js                  # Account creation & Google Sign Up
│   ├── (tabs)/
│   │   ├── _layout.js              # iOS NativeTabs & Android DraggablePillTabBar
│   │   ├── home.js                 # Hero, Your day (To-Dos), Your notes
│   │   ├── chats.js                # Text chat, Voice Orbiz mode, Conversations drawer
│   │   └── settings.js             # Profile, ElevenLabs/Groq usage & keys, Appearance, Logout
│   └── api/
│       ├── auth/                   # login, signup, google, me
│       ├── chat+api.ts             # Voice AI LLM + productivity tool calling
│       ├── chats+api.js            # Persistent chat CRUD + HTML AI chat + tools
│       ├── todos+api.js            # To-Do CRUD
│       ├── notes+api.js            # Notes CRUD
│       ├── transcribe+api.ts       # Groq Whisper STT
│       ├── speak+api.ts            # ElevenLabs TTS
│       ├── voice-usage+api.ts      # ElevenLabs subscription/credits usage
│       └── groq-usage+api.ts       # Groq rate-limit & quota usage
├── components/ui/                  # GradientOrb, AuthSheet, ChatUI, LatticeLoader
├── constants/agent.ts              # AI models, voice/chat prompts, VAD & TTS settings
├── hooks/                          # useSession, useGoogleAuth, useVoiceAgent
├── lib/                            # DB, auth, AI tools, API clients, caches, theme store
└── models/user.js                  # Mongoose User schema (chats, todos, myNotes, avatar)
```

---

## Environment Variables

Create a `.env` file in `my-app/` (or its parent directory; `src/lib/env.ts` checks both):

```env
MONGODB_URI=your_mongodb_connection_string
GROQ_API=your_groq_api_key
ELEVEN_LAB=your_elevenlabs_api_key

# Optional (for Google OAuth, custom JWT signing, and welcome emails)
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret
AUTH_SECRET=your_jwt_secret
EMAIL_USER=your_smtp_email
EMAIL_PASS=your_smtp_password
```

> **Tip:** To view live ElevenLabs character usage on `/api/voice-usage`, ensure your ElevenLabs API key has the `user_read` permission enabled.

---

## Getting Started

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Start the dev server**
   ```bash
   npm start
   ```
   (`npm start` launches Expo with `--max-old-space-size=8192`, and `metro.config.js` caps workers to `2` and excludes `example/` to prevent Metro heap exhaustion.)

3. **Lint & Typecheck**
   ```bash
   npx expo lint
   npx tsc --noEmit
   ```
