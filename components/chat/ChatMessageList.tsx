"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { ArrowDown, Loader2 } from "lucide-react";
import type { ChatMessage } from "@/lib/ai/tools";
import type { NormalizedMealDbRecipe } from "@/lib/recipes/mealdb";
import type { StructuredRecipe } from "@/lib/recipes/schema";
import ChatErrorBanner from "./ChatErrorBanner";
import ChatMessageItem from "./ChatMessageItem";
import ChatWelcomeScreen from "./ChatWelcomeScreen";

interface ChatMessageListProps {
  mainRef: RefObject<HTMLElement | null>;
  isHidden: boolean;
  messages: ChatMessage[];
  isBusy: boolean;
  isAwaitingAssistantStart: boolean;
  error: Error | undefined;
  chatSessionKey: number;
  activeCookAlongRecipeId: string | null;
  onSelectPrompt: (promptText: string) => void;
  onSelectRecipe: (recipe: NormalizedMealDbRecipe) => void;
  onImportUrl: (url: string) => void;
  onStartCookAlong: (recipe: StructuredRecipe) => void;
  onRetry: () => void;
}

/**
 * Scrollable conversation pane rendering the welcome screen or message log,
 * loading/error states, and a floating Scroll-to-bottom button when scrolled up.
 */
export default function ChatMessageList({
  mainRef,
  isHidden,
  messages,
  isBusy,
  isAwaitingAssistantStart,
  error,
  chatSessionKey,
  activeCookAlongRecipeId,
  onSelectPrompt,
  onSelectRecipe,
  onImportUrl,
  onStartCookAlong,
  onRetry,
}: ChatMessageListProps) {
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [showScrollToBottom, setShowScrollToBottom] = useState(false);

  const updateScrollToBottomVisibility = useCallback(() => {
    const el = mainRef.current;
    if (!el || isHidden) {
      return;
    }
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowScrollToBottom(distanceFromBottom > 120);
  }, [mainRef, isHidden]);

  useEffect(() => {
    if (messages.length > 0 && !isHidden) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isBusy, isHidden]);

  return (
    <div
      hidden={isHidden}
      className="relative flex min-h-0 flex-1 flex-col"
    >
      <main
        ref={mainRef}
        onScroll={updateScrollToBottomVisibility}
        className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 md:px-8 pt-3 sm:pt-6 pb-4 sm:pb-6 max-sm:[scrollbar-width:none] max-sm:[&::-webkit-scrollbar]:hidden sm:[scrollbar-gutter:stable_both-edges]"
      >
        <div className="mx-auto flex w-full max-w-[704px] flex-col gap-4 sm:gap-6 pb-2 sm:pb-4">
          {messages.length === 0 ? (
            <ChatWelcomeScreen
              key={chatSessionKey}
              shuffleOnMount={chatSessionKey > 0}
              onSelectPrompt={onSelectPrompt}
              disabled={isBusy}
            />
          ) : (
            <div
              role="log"
              aria-live="polite"
              aria-label="Chat conversation"
              className="flex flex-col gap-6"
            >
              {messages.map((message, messageIndex) => (
                <ChatMessageItem
                  key={message.id}
                  message={message}
                  isAwaitingText={isMessageAwaitingText(
                    message,
                    messageIndex === messages.length - 1,
                    isBusy,
                  )}
                  isBusy={isBusy}
                  activeCookAlongRecipeId={activeCookAlongRecipeId}
                  onSelectRecipe={onSelectRecipe}
                  onImportUrl={onImportUrl}
                  onStartCookAlong={onStartCookAlong}
                />
              ))}

              {isAwaitingAssistantStart && (
                <article className="flex flex-col w-full min-w-0 items-start">
                  <span className="mb-1 text-xs font-medium text-text-muted">
                    Cooking Companion
                  </span>
                  <div
                    className="flex items-center gap-2 py-1 text-sm text-text-muted"
                    aria-label="Cooking companion is thinking"
                  >
                    <Loader2
                      className="h-4 w-4 animate-spin text-accent-strong"
                      aria-hidden="true"
                    />
                    <span>Writing your response&hellip;</span>
                  </div>
                </article>
              )}
            </div>
          )}

          {error && <ChatErrorBanner error={error} onRetry={onRetry} />}

          <div ref={messagesEndRef} />
        </div>
      </main>

      {!isHidden && showScrollToBottom && messages.length > 0 && (
        <button
          type="button"
          onClick={() =>
            messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
          }
          aria-label="Scroll to bottom of chat"
          className="absolute right-4 bottom-3 z-10 inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-full border border-border bg-surface text-accent-strong shadow-sm transition-colors hover:bg-user-message focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-strong sm:right-6"
        >
          <ArrowDown className="h-5 w-5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

function isMessageAwaitingText(
  message: ChatMessage,
  isLastMessage: boolean,
  isBusy: boolean,
): boolean {
  if (!isLastMessage || !isBusy || message.role === "user") {
    return false;
  }

  const hasTextPart = message.parts.some(
    (p) => p.type === "text" && p.text.trim().length > 0,
  );
  const hasActiveTool = message.parts.some(
    (p) =>
      p.type.startsWith("tool-") &&
      "state" in p &&
      (p.state === "input-streaming" || p.state === "input-available"),
  );

  return !hasTextPart && !hasActiveTool;
}
