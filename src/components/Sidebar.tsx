import { useState } from 'react';
import {
  Check,
  Copy,
  MessageSquarePlus,
  PanelLeftClose,
  Quote,
  Trash2,
} from 'lucide-react';
import type { Conversation, SavedQuote } from '../types';
import { extractPlainTextForQuote, formatRelativeDate } from '../utils/storage';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  conversations: Conversation[];
  activeConversationId: string | null;
  onSelectConversation: (id: string) => void;
  onNewConversation: () => void;
  onDeleteConversation: (id: string) => void;
  savedQuotes: SavedQuote[];
  onDeleteQuote: (id: string) => void;
  onOpenSavedQuoteCard: (quote: SavedQuote) => void;
}

type SidebarTab = 'history' | 'quotes';

export function Sidebar({
  isOpen,
  onClose,
  conversations,
  activeConversationId,
  onSelectConversation,
  onNewConversation,
  onDeleteConversation,
  savedQuotes,
  onDeleteQuote,
  onOpenSavedQuoteCard,
}: SidebarProps) {
  const [tab, setTab] = useState<SidebarTab>('history');
  const [copiedQuoteId, setCopiedQuoteId] = useState<string | null>(null);

  const handleCopyQuote = async (quote: SavedQuote) => {
    const plain = extractPlainTextForQuote(quote.text);
    const formatted = `“${plain}”\n— Ask Osho`;
    try {
      await navigator.clipboard.writeText(formatted);
      setCopiedQuoteId(quote.id);
      window.setTimeout(() => setCopiedQuoteId(null), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const sidebarBody = (
    <div className="flex flex-col h-full w-[284px] bg-paper-muted border-r border-hairline">
      {/* Top action header */}
      <div className="flex items-center justify-between gap-2 px-4 pt-4 pb-3">
        <button
          type="button"
          onClick={() => {
            onNewConversation();
            if (window.innerWidth < 1024) onClose();
          }}
          className="flex-1 inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-paper border border-hairline hover:border-hairline-strong text-sm font-medium text-ink transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron/40 whitespace-nowrap cursor-pointer"
        >
          <MessageSquarePlus className="w-4 h-4 text-saffron" aria-hidden="true" />
          <span>New Reflection</span>
        </button>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close sidebar"
          title="Close sidebar"
          className="w-10 h-10 shrink-0 rounded-xl flex items-center justify-center text-ink-muted hover:text-ink hover:bg-linen transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron/40 cursor-pointer"
        >
          <PanelLeftClose className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* Segmented switcher */}
      <div className="px-4 pb-3">
        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-linen/70">
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`py-1.5 text-xs font-medium rounded-lg transition-colors duration-150 whitespace-nowrap cursor-pointer ${
              tab === 'history'
                ? 'bg-paper text-ink shadow-[0_1px_2px_rgba(31,27,24,0.06)]'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            History ({conversations.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('quotes')}
            className={`py-1.5 text-xs font-medium rounded-lg transition-colors duration-150 whitespace-nowrap cursor-pointer ${
              tab === 'quotes'
                ? 'bg-paper text-ink shadow-[0_1px_2px_rgba(31,27,24,0.06)]'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            Quotes ({savedQuotes.length})
          </button>
        </div>
      </div>

      {/* Scrollable content */}
      <div className="flex-1 overflow-y-auto scroll-serene px-3 pb-4">
        {tab === 'history' ? (
          conversations.length === 0 ? (
            <div className="px-3 py-10 text-center">
              <p className="font-serif italic text-sm text-ink-muted">
                Your past reflections will quietly rest here.
              </p>
            </div>
          ) : (
            <ul className="space-y-1">
              {conversations.map((conv) => {
                const isActive = conv.id === activeConversationId;
                return (
                  <li key={conv.id} className="group relative">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectConversation(conv.id);
                        if (window.innerWidth < 1024) onClose();
                      }}
                      className={`w-full text-left pl-3 pr-10 py-2.5 rounded-xl transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron/40 cursor-pointer ${
                        isActive
                          ? 'bg-linen text-ink'
                          : 'text-ink/85 hover:bg-linen/60 hover:text-ink'
                      }`}
                    >
                      <p className="text-[13.5px] font-medium truncate">
                        {conv.title}
                      </p>
                      <p className="mt-0.5 text-[11.5px] text-ink-muted">
                        {formatRelativeDate(conv.updatedAt)}
                        <span className="mx-1.5" aria-hidden="true">
                          ·
                        </span>
                        {Math.ceil(conv.messages.length / 2)}{' '}
                        {Math.ceil(conv.messages.length / 2) === 1
                          ? 'exchange'
                          : 'exchanges'}
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteConversation(conv.id);
                      }}
                      aria-label={`Delete conversation ${conv.title}`}
                      title="Delete"
                      className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-lg flex items-center justify-center text-ink-muted opacity-100 lg:opacity-0 lg:group-hover:opacity-100 focus-visible:opacity-100 hover:text-saffron hover:bg-paper/80 transition-all duration-150 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )
        ) : savedQuotes.length === 0 ? (
          <div className="px-3 py-10 text-center">
            <p className="font-serif italic text-sm text-ink-muted">
              Bookmark any response to keep your favorite words close.
            </p>
          </div>
        ) : (
          <ul className="space-y-2.5">
            {savedQuotes.map((quote) => (
              <li
                key={quote.id}
                className="p-3.5 rounded-xl bg-paper border border-hairline"
              >
                <p className="font-serif text-[13.5px] leading-relaxed text-ink/90 line-clamp-4">
                  “{extractPlainTextForQuote(quote.text)}”
                </p>
                <div className="mt-2.5 pt-2 border-t border-hairline flex items-center justify-between gap-2">
                  <span className="text-[11px] text-ink-muted">
                    {formatRelativeDate(quote.createdAt)}
                  </span>
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => handleCopyQuote(quote)}
                      aria-label="Copy quote"
                      title="Copy quote"
                      className="w-7 h-7 rounded-lg flex items-center justify-center text-ink-muted hover:text-ink hover:bg-paper-muted transition-colors cursor-pointer"
                    >
                      {copiedQuoteId === quote.id ? (
                        <Check className="w-3.5 h-3.5 text-saffron" aria-hidden="true" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenSavedQuoteCard(quote)}
                      aria-label="Open quote card"
                      title="Export as image"
                      className="w-7 h-7 rounded-lg flex items-center justify-center text-ink-muted hover:text-ink hover:bg-paper-muted transition-colors cursor-pointer"
                    >
                      <Quote className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteQuote(quote.id)}
                      aria-label="Remove saved quote"
                      title="Remove"
                      className="w-7 h-7 rounded-lg flex items-center justify-center text-ink-muted hover:text-saffron hover:bg-paper-muted transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Subtle footer */}
      <div className="px-5 py-3.5 border-t border-hairline">
        <p className="text-[11.5px] text-ink-muted leading-relaxed">
          Stored privately on this device.
        </p>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop collapsible sidebar */}
      <aside
        className={`hidden lg:block shrink-0 overflow-hidden transition-[width,opacity] duration-250 ease-out ${
          isOpen ? 'w-[284px] opacity-100' : 'w-0 opacity-0 pointer-events-none'
        }`}
        aria-label="Conversation history and saved quotes"
      >
        {sidebarBody}
      </aside>

      {/* Mobile slide-over drawer */}
      {isOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-ink/25 backdrop-blur-[1px] transition-opacity"
            onClick={onClose}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full shadow-2xl" aria-label="Sidebar navigation">
            {sidebarBody}
          </aside>
        </div>
      )}
    </>
  );
}
