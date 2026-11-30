"use client";

import {
  useState,
  useRef,
  useEffect,
  useLayoutEffect,
  useCallback,
  type RefObject,
} from "react";
import { useRouter } from "next/navigation";
import { useChat } from "@ai-sdk/react";
import type { FileUIPart } from "ai";
import ChatHeader from "./ChatHeader";
import ChatInputBar from "./ChatInputBar";
import ChatMessageList from "./ChatMessageList";
import { useSidebar } from "./ChatShell";
import RecipeCookAlongBanner from "@/components/recipes/RecipeCookAlongBanner";
import RecipeCookAlongView from "@/components/recipes/RecipeCookAlongView";
import { DEFAULT_MODEL_ID, type ModelId } from "@/config/models";
import {
  buildCookAlongRequestContext,
  clampCookAlongStepIndex,
} from "@/lib/recipes/cook-along";
import type { NormalizedMealDbRecipe } from "@/lib/recipes/mealdb";
import type { StructuredRecipe } from "@/lib/recipes/schema";
import type { ChatMessage } from "@/lib/ai/tools";

interface ChatInterfaceProps {
  initialChatId?: string;
  initialMessages?: ChatMessage[];
}

interface CookAlongState {
  recipe: StructuredRecipe;
  stepIndex: number;
  isMinimized: boolean;
}

function createChatId(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }

  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0"));
  return `${hex.slice(0, 4).join("")}-${hex.slice(4, 6).join("")}-${hex.slice(6, 8).join("")}-${hex.slice(8, 10).join("")}-${hex.slice(10, 16).join("")}`;
}

export default function ChatInterface({
  initialChatId,
  initialMessages,
}: ChatInterfaceProps) {
  const router = useRouter();
  const { registerNewChatHandler, refreshChats } = useSidebar();
  const [selectedModel, setSelectedModel] = useState<ModelId>(DEFAULT_MODEL_ID);
  const activeChatIdRef = useRef<string | null>(initialChatId ?? null);
  const mainRef = useRef<HTMLElement>(null);

  const {
    messages,
    sendMessage,
    status,
    error,
    setMessages,
    regenerate,
    clearError,
    stop,
  } = useChat<ChatMessage>({
    id: initialChatId,
    messages: initialMessages,
    onFinish: ({ isError, isAbort, isDisconnect }) => {
      if (!isError && !isAbort && !isDisconnect) {
        void refreshChats();
      }
    },
  });

  const cookAlong = useCookAlong(mainRef);

  const { chatSessionKey, resetChatState } = useChatReset({
    initialChatId,
    activeChatIdRef,
    registerNewChatHandler,
    stop,
    clearError,
    setMessages,
    onResetCookAlong: cookAlong.close,
  });

  const isBusy = status === "submitted" || status === "streaming";
  const isAwaitingAssistantStart =
    isBusy &&
    messages.length > 0 &&
    messages[messages.length - 1].role === "user";

  function buildRequestBody(chatId: string) {
    const cookAlongContext = cookAlong.getRequestContext();
    return {
      model: selectedModel,
      chatId,
      ...(cookAlongContext ? { cookAlongContext } : {}),
    };
  }

  function handleSendMessage({
    text,
    files,
  }: {
    text?: string;
    files?: FileUIPart[];
  }) {
    const hasFiles = Boolean(files && files.length > 0);
    if (!text && !hasFiles) {
      return;
    }

    const resolvedChatId = activeChatIdRef.current ?? createChatId();
    activeChatIdRef.current = resolvedChatId;

    if (typeof window !== "undefined" && window.location.pathname === "/") {
      window.history.replaceState(null, "", `/chat/${resolvedChatId}`);
    }

    const requestBody = buildRequestBody(resolvedChatId);
    if (text) {
      sendMessage({ text, files }, { body: requestBody });
    } else if (files && files.length > 0) {
      sendMessage({ files }, { body: requestBody });
    }
  }

  function handleRetry() {
    const resolvedChatId = activeChatIdRef.current ?? createChatId();
    activeChatIdRef.current = resolvedChatId;
    regenerate({ body: buildRequestBody(resolvedChatId) });
  }

  function handleSelectRecipe(recipe: NormalizedMealDbRecipe) {
    handleSendMessage({ text: `Show me the recipe for ${recipe.title}` });
  }

  function handleImportUrl(url: string) {
    handleSendMessage({ text: `Import the recipe from ${url}` });
  }

  function handleNewChat() {
    resetChatState();
    if (typeof window !== "undefined" && window.location.pathname !== "/") {
      router.push("/");
    }
  }

  return (
    <div className="relative flex h-full w-full flex-col bg-background text-text overflow-hidden">
      <ChatHeader
        onNewChat={handleNewChat}
        canNewChat={
          messages.length > 0 ||
          Boolean(error) ||
          isBusy ||
          Boolean(initialChatId)
        }
      />

      {cookAlong.isOpen && cookAlong.activeRecipe && (
        <RecipeCookAlongView
          recipe={cookAlong.activeRecipe}
          stepIndex={cookAlong.stepIndex}
          onStepChange={cookAlong.changeStep}
          onMinimize={cookAlong.minimize}
          onClose={cookAlong.close}
        />
      )}

      {cookAlong.isMinimized && cookAlong.activeRecipe && (
        <RecipeCookAlongBanner
          title={cookAlong.activeRecipe.title}
          stepNumber={cookAlong.stepIndex + 1}
          totalSteps={cookAlong.activeRecipe.steps.length}
          onViewCard={cookAlong.viewCard}
          onReturn={cookAlong.resume}
          onClose={cookAlong.close}
        />
      )}

      <ChatMessageList
        mainRef={mainRef}
        isHidden={cookAlong.isOpen}
        messages={messages}
        isBusy={isBusy}
        isAwaitingAssistantStart={isAwaitingAssistantStart}
        error={error}
        chatSessionKey={chatSessionKey}
        activeCookAlongRecipeId={cookAlong.activeRecipe?.id ?? null}
        onSelectPrompt={(promptText) =>
          handleSendMessage({ text: promptText })
        }
        onSelectRecipe={handleSelectRecipe}
        onImportUrl={handleImportUrl}
        onStartCookAlong={cookAlong.start}
        onRetry={handleRetry}
      />

      <div hidden={cookAlong.isOpen} className="shrink-0">
        <ChatInputBar
          key={chatSessionKey}
          onSendMessage={handleSendMessage}
          onStop={stop}
          isBusy={isBusy}
          selectedModel={selectedModel}
          onSelectModel={setSelectedModel}
        />
      </div>
    </div>
  );
}

function useCookAlong(mainRef: RefObject<HTMLElement | null>) {
  const [state, setState] = useState<CookAlongState | null>(null);

  const activeRecipe = state?.recipe ?? null;
  const stepIndex = state
    ? clampCookAlongStepIndex(state.stepIndex, state.recipe.steps.length)
    : 0;
  const isOpen = Boolean(state && !state.isMinimized);
  const isMinimized = Boolean(state && state.isMinimized);

  const start = useCallback((recipe: StructuredRecipe) => {
    setState((prev) => ({
      recipe,
      stepIndex:
        prev?.recipe.id === recipe.id
          ? clampCookAlongStepIndex(prev.stepIndex, recipe.steps.length)
          : 0,
      isMinimized: false,
    }));
  }, []);

  const changeStep = useCallback((nextIndex: number) => {
    setState((prev) =>
      prev
        ? {
            ...prev,
            stepIndex: clampCookAlongStepIndex(
              nextIndex,
              prev.recipe.steps.length,
            ),
          }
        : null,
    );
  }, []);

  const minimize = useCallback(() => {
    setState((prev) => (prev ? { ...prev, isMinimized: true } : null));
  }, []);

  const resume = useCallback(() => {
    setState((prev) => (prev ? { ...prev, isMinimized: false } : null));
  }, []);

  const close = useCallback(() => {
    setState(null);
  }, []);

  const viewCard = useCallback(() => {
    if (!activeRecipe || !mainRef.current) {
      return;
    }
    const matches = mainRef.current.querySelectorAll<HTMLElement>(
      `[data-recipe-id="${CSS.escape(activeRecipe.id)}"]`,
    );
    const latestCard = matches[matches.length - 1];
    latestCard?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [activeRecipe, mainRef]);

  const getRequestContext = useCallback(() => {
    return activeRecipe
      ? buildCookAlongRequestContext(activeRecipe, stepIndex)
      : null;
  }, [activeRecipe, stepIndex]);

  return {
    activeRecipe,
    stepIndex,
    isOpen,
    isMinimized,
    start,
    changeStep,
    minimize,
    resume,
    close,
    viewCard,
    getRequestContext,
  };
}

interface UseChatResetOptions {
  initialChatId?: string;
  activeChatIdRef: RefObject<string | null>;
  registerNewChatHandler: (handler: () => void) => () => void;
  stop: () => void;
  clearError: () => void;
  setMessages: (messages: ChatMessage[]) => void;
  onResetCookAlong: () => void;
}

function useChatReset({
  initialChatId,
  activeChatIdRef,
  registerNewChatHandler,
  stop,
  clearError,
  setMessages,
  onResetCookAlong,
}: UseChatResetOptions) {
  const [chatSessionKey, setChatSessionKey] = useState(0);

  const resetChatState = useCallback(() => {
    stop();
    clearError();
    setMessages([]);
    onResetCookAlong();
    activeChatIdRef.current = null;
    setChatSessionKey((prev) => prev + 1);
  }, [stop, clearError, setMessages, onResetCookAlong, activeChatIdRef]);

  const resetChatStateRef = useRef(resetChatState);

  useEffect(() => {
    resetChatStateRef.current = resetChatState;
  }, [resetChatState]);

  // Next.js Cache Components hides visited routes with React <Activity> instead of
  // unmounting them; clear a chat started on `/` once `/` becomes hidden.
  useLayoutEffect(() => {
    if (initialChatId) {
      return;
    }
    return () => {
      if (activeChatIdRef.current !== null) {
        resetChatStateRef.current();
      }
    };
  }, [initialChatId, activeChatIdRef]);

  useEffect(() => {
    if (initialChatId) {
      return;
    }
    return registerNewChatHandler(resetChatState);
  }, [initialChatId, registerNewChatHandler, resetChatState]);

  return { chatSessionKey, resetChatState };
}
