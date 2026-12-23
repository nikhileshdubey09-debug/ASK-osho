import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  MessageSquarePlus,
  PanelLeft,
  RotateCcw,
} from 'lucide-react';
import { Composer } from './components/Composer';
import { EmptyState } from './components/EmptyState';
import { MessageItem } from './components/MessageItem';
import { QuoteCardModal } from './components/QuoteCardModal';
import { Sidebar } from './components/Sidebar';
import type { Conversation, Message, SavedQuote } from './types';
import {
  createId,
  deriveConversationTitle,
  extractPlainTextForQuote,
  loadActiveConversationId,
  loadConversations,
  loadSavedQuotes,
  saveActiveConversationId,
  saveConversations,
  saveQuotes,
} from './utils/storage';

interface ActiveQuotePreview {
  text: string;
  question?: string;
}

export default function App() {
  const [conversations, setConversations] = useState<Conversation[]>(() =>
    loadConversations(),
  );
  const [activeConversationId, setActiveConversationId] = useState<string | null>(
    () => {
      const savedId = loadActiveConversationId();
      const all = loadConversations();
      return savedId && all.some((c) => c.id === savedId) ? savedId : null;
    },
  );
  const [savedQuotes, setSavedQuotes] = useState<SavedQuote[]>(() =>
    loadSavedQuotes(),
  );
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [inputValue, setInputValue] = useState('');
  const [streamingMessageId, setStreamingMessageId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastFailedQuestion, setLastFailedQuestion] = useState<string | null>(null);
  const [quotePreview, setQuotePreview] = useState<ActiveQuotePreview | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const shouldAutoScrollRef = useRef(true);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeConversationId) ?? null,
    [conversations, activeConversationId],
  );

  const isStreaming = streamingMessageId !== null;

  // Persist changes to localStorage
  useEffect(() => {
    saveConversations(conversations);
  }, [conversations]);

  useEffect(() => {
    saveActiveConversationId(activeConversationId);
  }, [activeConversationId]);

  useEffect(() => {
    saveQuotes(savedQuotes);
  }, [savedQuotes]);

  // Cancel any in-flight stream on unmount
  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  // Smart scroll following during streaming
  const scrollToBottomIfPinned = useCallback((behavior: ScrollBehavior = 'auto') => {
    const el = scrollContainerRef.current;
    if (!el || !shouldAutoScrollRef.current) return;
    el.scrollTo({ top: el.scrollHeight, behavior });
  }, []);

  useEffect(() => {
    if (isStreaming) {
      scrollToBottomIfPinned('auto');
    }
  }, [activeConversation?.messages, isStreaming, scrollToBottomIfPinned]);

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    shouldAutoScrollRef.current = distanceFromBottom < 120;
  };

  const stopStreaming = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setStreamingMessageId(null);
  }, []);

  const handleNewConversation = useCallback(() => {
    stopStreaming();
    setActiveConversationId(null);
    setErrorMessage(null);
    setLastFailedQuestion(null);
    setInputValue('');
    shouldAutoScrollRef.current = true;
  }, [stopStreaming]);

  const handleSelectConversation = useCallback(
    (id: string) => {
      stopStreaming();
      setActiveConversationId(id);
      setErrorMessage(null);
      setLastFailedQuestion(null);
      shouldAutoScrollRef.current = true;
      window.requestAnimationFrame(() => {
        const el = scrollContainerRef.current;
        if (el) el.scrollTop = el.scrollHeight;
      });
    },
    [stopStreaming],
  );

  const handleDeleteConversation = useCallback(
    (id: string) => {
      if (id === activeConversationId) {
        stopStreaming();
        setActiveConversationId(null);
        setErrorMessage(null);
        setLastFailedQuestion(null);
      }
      setConversations((prev) => prev.filter((c) => c.id !== id));
    },
    [activeConversationId, stopStreaming],
  );

  const isTextSavedAsQuote = useCallback(
    (text: string): boolean => {
      const normalized = extractPlainTextForQuote(text);
      return savedQuotes.some(
        (q) => extractPlainTextForQuote(q.text) === normalized,
      );
    },
    [savedQuotes],
  );

  const handleToggleQuoteText = useCallback(
    (text: string, question?: string) => {
      const normalized = extractPlainTextForQuote(text);
      if (!normalized) return;

      setSavedQuotes((prev) => {
        const exists = prev.find(
          (q) => extractPlainTextForQuote(q.text) === normalized,
        );
        if (exists) {
          return prev.filter((q) => q.id !== exists.id);
        }
        return [
          {
            id: createId(),
            text: normalized,
            question: question?.trim() || undefined,
            createdAt: Date.now(),
          },
          ...prev,
        ];
      });
    },
    [],
  );

  const handleDeleteQuote = useCallback((id: string) => {
    setSavedQuotes((prev) => prev.filter((q) => q.id !== id));
  }, []);

  const sendQuestion = useCallback(
    async (rawQuestion: string, options?: { isRetry?: boolean }) => {
      const trimmed = rawQuestion.trim();
      if (!trimmed || isStreaming) return;

      setErrorMessage(null);
      setLastFailedQuestion(null);
      setInputValue('');
      shouldAutoScrollRef.current = true;

      const now = Date.now();
      const userMessage: Message = {
        id: createId(),
        role: 'user',
        content: trimmed,
        createdAt: now,
      };
      const assistantMessageId = createId();
      const assistantMessage: Message = {
        id: assistantMessageId,
        role: 'assistant',
        content: '',
        createdAt: now + 1,
      };

      let targetConversationId = activeConversationId;
      let priorMessages: Message[] = [];

      if (!targetConversationId || !conversations.some((c) => c.id === targetConversationId)) {
        const newId = createId();
        targetConversationId = newId;
        const newConversation: Conversation = {
          id: newId,
          title: deriveConversationTitle(trimmed),
          messages: [userMessage, assistantMessage],
          createdAt: now,
          updatedAt: now,
        };
        setConversations((prev) => [newConversation, ...prev]);
        setActiveConversationId(newId);
      } else {
        const existing = conversations.find((c) => c.id === targetConversationId);
        if (existing) {
          priorMessages = options?.isRetry
            ? existing.messages.filter((m, idx) => {
                const isTrailingFailedUser =
                  idx === existing.messages.length - 1 &&
                  m.role === 'user' &&
                  m.content === trimmed;
                return !isTrailingFailedUser;
              })
            : existing.messages;
        }

        setConversations((prev) => {
          const updated = prev.map((c) => {
            if (c.id !== targetConversationId) return c;
            const base = options?.isRetry ? priorMessages : c.messages;
            return {
              ...c,
              messages: [...base, userMessage, assistantMessage],
              updatedAt: now,
            };
          });
          return updated.sort((a, b) => b.updatedAt - a.updatedAt);
        });
      }

      const historyPayload = [...priorMessages, userMessage]
        .filter((m) => m.content.trim().length > 0)
        .map((m) => ({ role: m.role, content: m.content }));

      const controller = new AbortController();
      abortControllerRef.current = controller;
      setStreamingMessageId(assistantMessageId);

      const updateAssistantContent = (chunk: string) => {
        setConversations((prev) =>
          prev.map((c) => {
            if (c.id !== targetConversationId) return c;
            return {
              ...c,
              messages: c.messages.map((m) =>
                m.id === assistantMessageId
                  ? { ...m, content: m.content + chunk }
                  : m,
              ),
              updatedAt: Date.now(),
            };
          }),
        );
      };

      const removeEmptyAssistant = () => {
        setConversations((prev) =>
          prev.map((c) => {
            if (c.id !== targetConversationId) return c;
            return {
              ...c,
              messages: c.messages.filter(
                (m) => !(m.id === assistantMessageId && m.content.trim() === ''),
              ),
            };
          }),
        );
      };

      try {
        const response = await fetch('/api/ask', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ messages: historyPayload }),
          signal: controller.signal,
        });

        if (!response.ok) {
          let errText = 'Unable to reach the server right now. Please try again.';
          try {
            const errJson = await response.json();
            if (errJson && typeof errJson.error === 'string') {
              errText = errJson.error;
            }
          } catch {
            // Keep default message
          }
          throw new Error(errText);
        }

        if (!response.body) {
          throw new Error('The response stream could not be opened.');
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let receivedAnyText = false;

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split('\n\n');
          buffer = frames.pop() ?? '';

          for (const frame of frames) {
            const line = frame
              .split('\n')
              .find((l) => l.startsWith('data:'));
            if (!line) continue;

            const jsonStr = line.slice(5).trim();
            if (!jsonStr) continue;

            let event: { type?: string; text?: string; message?: string };
            try {
              event = JSON.parse(jsonStr);
            } catch {
              continue;
            }

            if (event.type === 'delta' && typeof event.text === 'string') {
              receivedAnyText = true;
              updateAssistantContent(event.text);
            } else if (event.type === 'error') {
              throw new Error(
                event.message || 'An unexpected interruption occurred.',
              );
            }
          }
        }

        if (!receivedAnyText) {
          removeEmptyAssistant();
          setErrorMessage(
            'The silence returned empty. Please try asking your question again.',
          );
          setLastFailedQuestion(trimmed);
        }
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') {
          removeEmptyAssistant();
          return;
        }
        removeEmptyAssistant();
        setErrorMessage(
          err instanceof Error
            ? err.message
            : 'Unable to receive a response right now. Please try again.',
        );
        setLastFailedQuestion(trimmed);
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
        setStreamingMessageId(null);
      }
    },
    [activeConversationId, conversations, isStreaming],
  );

  const handleSubmit = () => {
    void sendQuestion(inputValue);
  };

  const handleRetry = () => {
    if (!lastFailedQuestion) return;
    void sendQuestion(lastFailedQuestion, { isRetry: true });
  };

  const hasMessages = Boolean(activeConversation && activeConversation.messages.length > 0);

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-paper text-ink">
      {/* Collapsible sidebar */}
      <Sidebar
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        conversations={conversations}
        activeConversationId={activeConversationId}
        onSelectConversation={handleSelectConversation}
        onNewConversation={handleNewConversation}
        onDeleteConversation={handleDeleteConversation}
        savedQuotes={savedQuotes}
        onDeleteQuote={handleDeleteQuote}
        onOpenSavedQuoteCard={(quote) =>
          setQuotePreview({ text: quote.text, question: quote.question })
        }
      />

      {/* Main serene reading column */}
      <div className="flex-1 flex flex-col min-w-0 h-full">
        {/* Minimal single-row header */}
        <header className="shrink-0 h-14 px-4 sm:px-6 flex items-center justify-between gap-4 border-b border-hairline/70 bg-paper/90 backdrop-blur-sm">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setIsSidebarOpen((prev) => !prev)}
              aria-label={isSidebarOpen ? 'Hide history sidebar' : 'Show history sidebar'}
              title={isSidebarOpen ? 'Hide history' : 'History & saved quotes'}
              className="w-9 h-9 rounded-lg flex items-center justify-center text-ink-muted hover:text-ink hover:bg-paper-muted transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron/40 shrink-0 cursor-pointer"
            >
              <PanelLeft className="w-[18px] h-[18px]" aria-hidden="true" />
            </button>

            {hasMessages && (
              <button
                type="button"
                onClick={handleNewConversation}
                className="font-serif text-[17px] font-medium tracking-tight text-ink hover:text-saffron transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Ask Osho
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {hasMessages && (
              <button
                type="button"
                onClick={handleNewConversation}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-ink-secondary hover:text-ink hover:bg-paper-muted border border-hairline transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <MessageSquarePlus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>New Reflection</span>
              </button>
            )}
          </div>
        </header>

        {/* Scrollable reading canvas */}
        <main
          ref={scrollContainerRef}
          onScroll={handleScroll}
          className="flex-1 overflow-y-auto scroll-serene"
        >
          {!hasMessages ? (
            <EmptyState
              onSelectQuestion={(question) => void sendQuestion(question)}
              disabled={isStreaming}
            />
          ) : (
            <div className="max-w-2xl mx-auto px-5 sm:px-6 pt-4 pb-8">
              {activeConversation?.messages.map((message, index) => {
                const previousUserMessage =
                  message.role === 'assistant'
                    ? [...activeConversation.messages.slice(0, index)]
                        .reverse()
                        .find((m) => m.role === 'user')
                    : undefined;

                return (
                  <MessageItem
                    key={message.id}
                    message={message}
                    relatedQuestion={previousUserMessage?.content}
                    isStreaming={message.id === streamingMessageId}
                    isBookmarked={
                      message.role === 'assistant' &&
                      isTextSavedAsQuote(message.content)
                    }
                    onToggleBookmark={(msg, q) =>
                      handleToggleQuoteText(msg.content, q)
                    }
                    onOpenQuoteCard={(msg, q) =>
                      setQuotePreview({ text: msg.content, question: q })
                    }
                  />
                );
              })}

              {errorMessage && (
                <div
                  role="alert"
                  className="mt-4 p-4 rounded-xl bg-saffron-soft/65 border border-saffron/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-gentle-in"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertCircle
                      className="w-4 h-4 text-saffron shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <p className="text-sm text-ink leading-relaxed">
                      {errorMessage}
                    </p>
                  </div>

                  {lastFailedQuestion && (
                    <button
                      type="button"
                      onClick={handleRetry}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-paper border border-hairline hover:border-saffron/40 text-xs font-medium text-ink transition-colors shrink-0 whitespace-nowrap cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Try again</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </main>

        {/* Distraction-free input composer */}
        <Composer
          value={inputValue}
          onChange={setInputValue}
          onSubmit={handleSubmit}
          onStop={stopStreaming}
          isStreaming={isStreaming}
        />
      </div>

      {/* Quote Card Modal */}
      {quotePreview && (
        <QuoteCardModal
          text={quotePreview.text}
          question={quotePreview.question}
          isSaved={isTextSavedAsQuote(quotePreview.text)}
          onToggleSave={() =>
            handleToggleQuoteText(quotePreview.text, quotePreview.question)
          }
          onClose={() => setQuotePreview(null)}
        />
      )}
    </div>
  );
}
