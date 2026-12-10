import {
  chatWithGroqTools,
  type GroqChatMessage,
  type GroqToolCall,
  type GroqToolDefinition,
} from "@/lib/groq";

const ADD_TODO_TAG_RE = /\[ADD_TODO:\s*([^\]]+?)\]/gi;
const ADD_NOTE_TAG_RE = /\[ADD_NOTE:\s*([^\]]+?)\]/gi;

export interface TodoItem {
  _id?: string;
  text: string;
  done?: boolean;
}

export interface NoteItem {
  _id?: string;
  title?: string;
  body?: string;
  updatedAt?: Date | string;
}

export interface AddedNote {
  title: string;
  body: string;
}

export interface UserWithProductivity {
  todos: TodoItem[];
  myNotes: NoteItem[];
}

export const PRODUCTIVITY_TOOLS: GroqToolDefinition[] = [
  {
    type: "function",
    function: {
      name: "add_todo",
      description:
        "Save a new task or reminder to the user's To-Do list. Only call this when the user asks to add a task or reminder and the task description is known.",
      parameters: {
        type: "object",
        properties: {
          text: {
            type: "string",
            description: "Concise non-empty task or reminder description.",
          },
        },
        required: ["text"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "add_note",
      description:
        "Save a new personal note to Your Notes. ONLY call this once the user has provided BOTH a title AND distinct note content (body). Never copy the title into body and never call this before asking for the note content.",
      parameters: {
        type: "object",
        properties: {
          title: {
            type: "string",
            description: "Short non-empty title for the note.",
          },
          body: {
            type: "string",
            description:
              "Non-empty note content provided by the user (must NOT be copied from title).",
          },
        },
        required: ["title", "body"],
      },
    },
  },
];

export function buildTodoSystemPrompt(
  basePrompt: string,
  todos: TodoItem[] = [],
  notes: NoteItem[] = [],
): string {
  const todoSummary =
    todos.length > 0
      ? todos
          .slice(-20)
          .map((t) => `${t.done ? "[done] " : ""}${t.text}`)
          .join("; ")
      : "none";

  const noteSummary =
    notes.length > 0
      ? notes
          .slice(-15)
          .map((n) => n.title || "Untitled Note")
          .join("; ")
      : "none";

  return [
    basePrompt.trim(),
    "You have access to the user's To-Do list and Notes (Your Notes) through the add_todo and add_note tools.",
    `Current To-Do items: ${todoSummary}.`,
    `Current Note titles: ${noteSummary}.`,
    [
      "When the user asks to add a reminder, task, or to-do (for example \"add a reminder to do Homework\"), call add_todo and then confirm naturally.",
      "When the user says to start taking notes or asks to save a note:",
      "1) If they have NOT provided a title yet, ask concisely for the note title first.",
      "2) Once you have the title, if they have NOT provided the note content yet, ask what they want to write in the note—do NOT call add_note yet.",
      "3) Once you have BOTH a non-empty title and non-empty note content (across turns or in one message), call add_note and then confirm naturally that it was saved to Your Notes.",
      "NEVER say a task or note was saved unless the corresponding tool returned saved: true.",
    ].join(" "),
  ].join("\n\n");
}

function appendToUser(
  user: UserWithProductivity | null | undefined,
  addedTodos: string[],
  addedNotes: AddedNote[],
): void {
  if (!user) return;
  if (!Array.isArray(user.todos)) user.todos = [];
  if (!Array.isArray(user.myNotes)) user.myNotes = [];

  for (const text of addedTodos) {
    user.todos.push({ text, done: false });
  }
  for (const note of addedNotes) {
    user.myNotes.push({
      title: note.title,
      body: note.body,
      updatedAt: new Date(),
    });
  }
}

function executeProductivityToolCall(
  toolCall: GroqToolCall,
  user: UserWithProductivity | null | undefined,
  addedTodos: string[],
  addedNotes: AddedNote[],
): Record<string, unknown> {
  let args: Record<string, unknown> = {};
  try {
    args = JSON.parse(toolCall.function.arguments || "{}") as Record<
      string,
      unknown
    >;
  } catch {
    return { saved: false, error: "Invalid tool arguments JSON." };
  }

  if (toolCall.function.name === "add_todo") {
    const text = typeof args.text === "string" ? args.text.trim() : "";
    if (!text) {
      return {
        saved: false,
        error: "Task text is missing. Ask the user what task to add.",
      };
    }
    if (!user) {
      return {
        saved: false,
        error: "User is not signed in, so the task could not be saved.",
      };
    }
    const cleanText = text.slice(0, 200);
    addedTodos.push(cleanText);
    return { saved: true, text: cleanText };
  }

  if (toolCall.function.name === "add_note") {
    const title = typeof args.title === "string" ? args.title.trim() : "";
    const body = typeof args.body === "string" ? args.body.trim() : "";
    if (!title) {
      return {
        saved: false,
        error: "Note title is missing. Ask the user what to title the note.",
      };
    }
    if (!body || body.toLowerCase() === title.toLowerCase()) {
      return {
        saved: false,
        error:
          "Distinct note content (body) is missing. Do NOT copy the title into body and do NOT claim the note is saved—ask the user what they want to write in the note.",
      };
    }
    if (!user) {
      return {
        saved: false,
        error: "User is not signed in, so the note could not be saved.",
      };
    }
    const note: AddedNote = {
      title: title.slice(0, 120),
      body: body.slice(0, 5000),
    };
    addedNotes.push(note);
    return { saved: true, title: note.title };
  }

  return { saved: false, error: `Unknown tool: ${toolCall.function.name}` };
}

export function extractAndApplyTodos(
  rawReply: string,
  user?: UserWithProductivity | null,
): { reply: string; addedTodos: string[]; addedNotes: AddedNote[] } {
  const addedTodos: string[] = [];
  const addedNotes: AddedNote[] = [];

  const cleanReply = rawReply
    .replace(ADD_TODO_TAG_RE, (_, rawTask: string) => {
      const task = rawTask.trim();
      if (task) {
        addedTodos.push(task);
      }
      return "";
    })
    .replace(ADD_NOTE_TAG_RE, (_, rawNote: string) => {
      const sep = rawNote.indexOf("|");
      const title =
        sep === -1
          ? "Untitled Note"
          : rawNote.slice(0, sep).trim() || "Untitled Note";
      const body = sep === -1 ? rawNote.trim() : rawNote.slice(sep + 1).trim();
      if (title && body) {
        addedNotes.push({ title, body });
      }
      return "";
    })
    .trim();

  appendToUser(user, addedTodos, addedNotes);

  let reply = cleanReply;
  if (!reply && addedTodos.length > 0) {
    reply = `Added "${addedTodos[0]}" to your To-Do list.`;
  } else if (!reply && addedNotes.length > 0) {
    reply = `Saved "${addedNotes[0].title}" to Your Notes.`;
  }

  return { reply, addedTodos, addedNotes };
}

export async function runAssistantWithProductivityTools(options: {
  basePrompt: string;
  history: { role: "user" | "assistant"; content: string }[];
  user?: UserWithProductivity | null;
  model?: string;
  maxTokens?: number;
  apiKey?: string;
}): Promise<{ reply: string; addedTodos: string[]; addedNotes: AddedNote[] }> {
  const systemPrompt = buildTodoSystemPrompt(
    options.basePrompt,
    options.user?.todos || [],
    options.user?.myNotes || [],
  );

  const messages: GroqChatMessage[] = [
    { role: "system", content: systemPrompt },
    ...options.history.map((m) => ({ role: m.role, content: m.content })),
  ];

  const firstTurn = await chatWithGroqTools(messages, {
    model: options.model,
    maxTokens: options.maxTokens,
    apiKey: options.apiKey,
    tools: PRODUCTIVITY_TOOLS,
    toolChoice: "auto",
  });

  const toolAddedTodos: string[] = [];
  const toolAddedNotes: AddedNote[] = [];
  let rawReply = firstTurn.content;

  if (firstTurn.toolCalls.length > 0) {
    const toolMessages: GroqChatMessage[] = firstTurn.toolCalls.map((call) => {
      const result = executeProductivityToolCall(
        call,
        options.user,
        toolAddedTodos,
        toolAddedNotes,
      );
      return {
        role: "tool",
        tool_call_id: call.id,
        content: JSON.stringify(result),
      };
    });

    appendToUser(options.user, toolAddedTodos, toolAddedNotes);

    const followUp = await chatWithGroqTools(
      [
        ...messages,
        {
          role: "assistant",
          content: firstTurn.content || null,
          tool_calls: firstTurn.toolCalls,
        },
        ...toolMessages,
      ],
      {
        model: options.model,
        maxTokens: options.maxTokens,
        apiKey: options.apiKey,
        tools: PRODUCTIVITY_TOOLS,
        toolChoice: "none",
      },
    );

    rawReply = followUp.content;
  }

  const fallback = extractAndApplyTodos(rawReply, options.user);
  const addedTodos = [...toolAddedTodos, ...fallback.addedTodos];
  const addedNotes = [...toolAddedNotes, ...fallback.addedNotes];

  let reply = fallback.reply;
  if (!reply && addedTodos.length > 0) {
    reply = `Added "${addedTodos[0]}" to your To-Do list.`;
  } else if (!reply && addedNotes.length > 0) {
    reply = `Saved "${addedNotes[0].title}" to Your Notes.`;
  }

  return { reply, addedTodos, addedNotes };
}
