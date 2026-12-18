export type ChatRole = "user" | "assistant";
export type ChatStatus = "done" | "loading" | "error";

export type ChatMessage = {
  id: string;
  role: ChatRole;
  content: string;
  status: ChatStatus;
  error?: string;
};

export type ChatState = {
  messages: ChatMessage[];
  /** True while the assistant is answering. */
  busy: boolean;
};

export const MAX_CHAT_HISTORY = 10;

export function createChatState(): ChatState {
  return { messages: [], busy: false };
}

function nextId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
}

export function canSendChat(state: ChatState, text: string): boolean {
  return !state.busy && text.trim().length > 0;
}

/**
 * Add the user's message and an empty assistant bubble in the loading state.
 * The two ids let the caller fill or fail the assistant bubble later.
 */
export function startChatTurn(
  state: ChatState,
  text: string,
): {
  state: ChatState;
  userMessageId: string;
  assistantMessageId: string;
} {
  const content = text.trim();
  const userMessageId = nextId("user");
  const assistantMessageId = nextId("assistant");
  return {
    userMessageId,
    assistantMessageId,
    state: {
      busy: true,
      messages: [
        ...state.messages,
        { id: userMessageId, role: "user", content, status: "done" },
        {
          id: assistantMessageId,
          role: "assistant",
          content: "",
          status: "loading",
        },
      ],
    },
  };
}

export function appendAssistantDelta(
  state: ChatState,
  assistantMessageId: string,
  delta: string,
): ChatState {
  if (!delta) return state;
  return {
    ...state,
    messages: state.messages.map((message) =>
      message.id === assistantMessageId && message.role === "assistant"
        ? { ...message, content: message.content + delta, status: "loading" }
        : message,
    ),
  };
}

export function completeAssistantMessage(
  state: ChatState,
  assistantMessageId: string,
  text?: string,
): ChatState {
  return {
    busy: false,
    messages: state.messages.map((message) =>
      message.id === assistantMessageId && message.role === "assistant"
        ? {
            ...message,
            content: (text ?? message.content).trim(),
            status: "done",
            error: undefined,
          }
        : message,
    ),
  };
}

export function failAssistantMessage(
  state: ChatState,
  assistantMessageId: string,
  message: string,
): ChatState {
  return {
    busy: false,
    messages: state.messages.map((m) =>
      m.id === assistantMessageId && m.role === "assistant"
        ? { ...m, status: "error", error: message }
        : m,
    ),
  };
}

/** Clear a failed or partial assistant bubble and start it again. */
export function retryAssistantMessage(
  state: ChatState,
  assistantMessageId: string,
): ChatState {
  if (state.busy) return state;
  return {
    busy: true,
    messages: state.messages.map((message) =>
      message.id === assistantMessageId && message.role === "assistant"
        ? { ...message, content: "", status: "loading", error: undefined }
        : message,
    ),
  };
}

/** Plain history for the request helper: done turns only. */
export function chatTurns(messages: ChatMessage[]): {
  role: ChatRole;
  content: string;
}[] {
  return messages
    .filter((m) => m.status === "done" && m.content.trim().length > 0)
    .slice(-MAX_CHAT_HISTORY)
    .map((m) => ({ role: m.role, content: m.content.trim() }));
}

export function clearChatState(): ChatState {
  return createChatState();
}
