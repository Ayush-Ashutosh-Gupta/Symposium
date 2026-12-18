"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, MessageCircle, RotateCcw, Send, X } from "lucide-react";
import {
  appendAssistantDelta,
  canSendChat,
  chatTurns,
  completeAssistantMessage,
  createChatState,
  failAssistantMessage,
  retryAssistantMessage,
  startChatTurn,
  type ChatMessage,
  type ChatState,
} from "@/lib/assistant/chat-state";
import { requestChatReply } from "@/lib/assistant/chat-client";
import { resolveModelId } from "@/lib/ai/model-store";
import { cn } from "@/lib/utils";

/** One bubble. Defined at module scope so a streamed delta does not remount
 * every message in the list. */
function ChatBubble({
  message,
  onRetry,
}: {
  message: ChatMessage;
  onRetry: (messageId: string) => void;
}) {
  const isUser = message.role === "user";
  return (
    <div
      className={cn(
        "flex max-w-[90%] flex-col gap-1",
        isUser ? "items-end self-end" : "items-start self-start",
      )}
    >
      {!isUser ? (
        <span className="font-mono text-[0.5rem] tracking-[0.2em] text-muted-foreground uppercase">
          Symposium-AI
        </span>
      ) : null}
      <div
        className={cn(
          "rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed break-words whitespace-pre-wrap",
          isUser
            ? "rounded-br-md border border-border/12 bg-foreground/12 text-foreground"
            : "glass-quiet rounded-bl-md text-foreground/90",
        )}
      >
        {message.content}
        {message.status === "loading" ? (
          <span
            className={cn(
              "inline-flex items-center gap-1.5",
              message.content ? "ml-2 align-middle" : "",
            )}
            aria-label="Symposium-AI is answering"
          >
            {message.content ? null : <span className="sr-only">Thinking</span>}
            <span className="inline-flex gap-1">
              <span className="size-1.5 animate-pulse rounded-full bg-foreground/55" />
              <span className="size-1.5 animate-pulse rounded-full bg-foreground/55 [animation-delay:150ms]" />
              <span className="size-1.5 animate-pulse rounded-full bg-foreground/55 [animation-delay:300ms]" />
            </span>
          </span>
        ) : null}
      </div>
      {message.status === "error" ? (
        <div className="flex flex-col items-start gap-1.5">
          <p className="text-[0.7rem] leading-relaxed text-foreground/75">
            {message.error || "The reply failed."}
          </p>
          <button
            type="button"
            onClick={() => onRetry(message.id)}
            className="glass-quiet inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[0.68rem] text-muted-foreground transition-all duration-300 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/35 focus-visible:outline-none"
          >
            <RotateCcw className="size-3" />
            Retry
          </button>
        </div>
      ) : null}
    </div>
  );
}

/**
 * Right-side helper chatbot. The glass button sits at the bottom right on
 * every page. On wide screens the slim panel opens in the empty right margin
 * beside the page; on narrower screens it slides over as a drawer.
 * The conversation stays in memory while the page stays open.
 */
export function ChatDock() {
  const [open, setOpen] = useState(false);
  const [chat, setChat] = useState<ChatState>(createChatState);
  const [input, setInput] = useState("");
  const abortRef = useRef<AbortController | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const pendingDeltasRef = useRef("");
  const rafRef = useRef<number | null>(null);

  function cancelPendingDeltas() {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    pendingDeltasRef.current = "";
  }

  function takePendingDeltas(): string {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    const text = pendingDeltasRef.current;
    pendingDeltasRef.current = "";
    return text;
  }

  function queueDelta(messageId: string, delta: string) {
    pendingDeltasRef.current += delta;
    if (rafRef.current !== null) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      const text = pendingDeltasRef.current;
      pendingDeltasRef.current = "";
      if (!text) return;
      setChat((prev) => appendAssistantDelta(prev, messageId, text));
    });
  }

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  useEffect(() => {
    const el = listRef.current;
    if (!el || !open) return;
    el.scrollTop = el.scrollHeight;
  }, [chat.messages, open]);

  async function runReply(
    nextState: ChatState,
    assistantMessageId: string,
  ): Promise<void> {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const turns = chatTurns(nextState.messages);
    const result = await requestChatReply({
      messages: turns,
      model: resolveModelId(),
      signal: controller.signal,
      onDelta: (delta) => queueDelta(assistantMessageId, delta),
      onReset: () => {
        cancelPendingDeltas();
        setChat((prev) => ({
          ...prev,
          busy: true,
          messages: prev.messages.map((m) =>
            m.id === assistantMessageId && m.role === "assistant"
              ? { ...m, content: "", status: "loading", error: undefined }
              : m,
          ),
        }));
      },
      onRetry: () => {
        cancelPendingDeltas();
        setChat((prev) => {
          const reset = retryAssistantMessage(prev, assistantMessageId);
          // retryAssistantMessage returns the same state when busy; the turn
          // is already busy here, so clear the bubble directly.
          return {
            ...reset,
            busy: true,
            messages: reset.messages.map((m) =>
              m.id === assistantMessageId && m.role === "assistant"
                ? { ...m, content: "", status: "loading", error: undefined }
                : m,
            ),
          };
        });
      },
    });
    if (abortRef.current !== controller) return;
    const pending = takePendingDeltas();
    if (result.ok) {
      setChat((prev) =>
        completeAssistantMessage(
          appendAssistantDelta(prev, assistantMessageId, pending),
          assistantMessageId,
          result.text,
        ),
      );
    } else {
      setChat((prev) =>
        failAssistantMessage(
          appendAssistantDelta(prev, assistantMessageId, pending),
          assistantMessageId,
          result.message,
        ),
      );
    }
  }

  function send() {
    if (!canSendChat(chat, input)) return;
    const started = startChatTurn(chat, input);
    setChat(started.state);
    setInput("");
    void runReply(started.state, started.assistantMessageId);
  }

  function retry(messageId: string) {
    if (chat.busy) return;
    cancelPendingDeltas();
    // Clear the failed bubble first, then run one fresh turn.
    const cleared: ChatState = {
      ...chat,
      busy: false,
      messages: chat.messages.map((m) =>
        m.id === messageId && m.role === "assistant"
          ? { ...m, content: "", status: "loading", error: undefined }
          : m,
      ),
    };
    setChat({ ...cleared, busy: true });
    void runReply(cleared, messageId);
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      send();
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={open ? "Close Symposium-AI chat" : "Open Symposium-AI chat"}
        aria-expanded={open}
        className="glass-raised glass-spec group fixed right-4 bottom-4 z-50 grid size-14 place-items-center rounded-full text-foreground transition-all duration-300 hover:-translate-y-0.5 hover:border-border-strong/25 focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none active:translate-y-0 motion-reduce:transition-none"
      >
        {open ? (
          <X className="size-5 transition-transform duration-300 group-hover:rotate-90" />
        ) : (
          <MessageCircle className="size-5 transition-transform duration-300 group-hover:-translate-y-0.5" />
        )}
        {chat.busy && !open ? (
          <span
            aria-hidden="true"
            className="absolute top-1.5 right-1.5 size-2 animate-pulse rounded-full bg-[var(--accent-signal)]"
          />
        ) : null}
      </button>

      {open ? (
        <button
          type="button"
          aria-label="Close chat"
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-40 cursor-default bg-background/45 backdrop-blur-[2px] min-[1800px]:hidden"
        />
      ) : null}

      <aside
        role="dialog"
        aria-modal="false"
        aria-label="Symposium-AI helper chat"
        aria-hidden={!open}
        inert={!open}
        className={cn(
          "glass-raised glass-edge-line fixed top-16 right-3 bottom-24 z-50 flex w-[min(370px,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-3xl transition-all duration-300 ease-out motion-reduce:transition-none",
          "min-[1800px]:top-24 min-[1800px]:right-6 min-[1800px]:bottom-24 min-[1800px]:w-[290px]",
          open
            ? "pointer-events-auto translate-x-0 opacity-100"
            : "pointer-events-none translate-x-6 opacity-0",
        )}
      >
        <header className="flex items-center gap-2.5 border-b border-border/10 px-4 py-3">
          <span
            aria-hidden="true"
            className="grid size-8 shrink-0 place-items-center rounded-full border border-border/15 bg-foreground/6 text-foreground/85 shadow-[inset_0_1px_0_var(--glass-highlight)]"
          >
            <MessageCircle className="size-3.5" />
          </span>
          <div className="flex min-w-0 flex-col">
            <h2 className="text-sm font-medium tracking-tight">Symposium-AI</h2>
            <span className="font-mono text-[0.5rem] tracking-[0.2em] text-muted-foreground uppercase">
              Helper chat · anonymous
            </span>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close chat panel"
            className="glass-quiet ml-auto grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground transition-all duration-300 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/35 focus-visible:outline-none"
          >
            <X className="size-3.5" />
          </button>
        </header>

        <div
          ref={listRef}
          className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-4"
          aria-live="polite"
        >
          {chat.messages.length === 0 ? (
            <div className="m-auto flex max-w-[16rem] flex-col items-center gap-2 text-center">
              <MessageCircle className="size-5 text-muted-foreground/70" />
              <p className="text-xs leading-relaxed text-muted-foreground">
                Ask Symposium-AI about the app, or about anything else. Your
                chat stays on this page until you close it.
              </p>
            </div>
          ) : (
            chat.messages.map((message) => (
              <ChatBubble key={message.id} message={message} onRetry={retry} />
            ))
          )}
        </div>

        <form
          onSubmit={(event) => {
            event.preventDefault();
            send();
          }}
          className="flex items-end gap-2 border-t border-border/10 p-3"
        >
          <label htmlFor="assistant-chat-input" className="sr-only">
            Message Symposium-AI
          </label>
          <textarea
            id="assistant-chat-input"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={onKeyDown}
            rows={1}
            maxLength={4000}
            placeholder="Ask anything…"
            className="max-h-28 min-h-10 flex-1 resize-none rounded-2xl border border-border/10 bg-foreground/4 px-3.5 py-2.5 text-sm leading-relaxed text-foreground transition-all duration-300 placeholder:text-muted-foreground/70 hover:border-border-strong/18 focus:border-border-strong/30 focus:bg-foreground/7 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/25"
          />
          <button
            type="submit"
            disabled={!canSendChat(chat, input)}
            aria-label="Send message"
            className="glass-raised grid size-10 shrink-0 place-items-center rounded-full text-foreground transition-all duration-300 hover:-translate-y-0.5 hover:border-border-strong/25 focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:translate-y-0"
          >
            {chat.busy ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Send className="size-4" />
            )}
          </button>
        </form>
      </aside>
    </>
  );
}
