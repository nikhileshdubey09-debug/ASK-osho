import { useState } from 'react';
import { Bookmark, Check, Copy, Quote } from 'lucide-react';
import type { Message } from '../types';
import { extractPlainTextForQuote } from '../utils/storage';

interface MessageItemProps {
  message: Message;
  relatedQuestion?: string;
  isStreaming?: boolean;
  isBookmarked: boolean;
  onToggleBookmark: (message: Message, question?: string) => void;
  onOpenQuoteCard: (message: Message, question?: string) => void;
}

/**
 * Safely renders gentle inline emphasis (**bold** and *italic*) as React nodes
 * without any raw HTML injection.
 */
function renderInlineEmphasis(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|\*[^*]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={match.index} className="font-medium text-ink">
          {token.slice(2, -2)}
        </strong>,
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      parts.push(
        <em key={match.index} className="italic text-ink/95">
          {token.slice(1, -1)}
        </em>,
      );
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts;
}

const AVATAR_SRC = '/src/assets/images/serene_sage_portrait_1798012650153.jpg';

export function MessageItem({
  message,
  relatedQuestion,
  isStreaming = false,
  isBookmarked,
  onToggleBookmark,
  onOpenQuoteCard,
}: MessageItemProps) {
  const [copied, setCopied] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const handleCopy = async () => {
    const plain = extractPlainTextForQuote(message.content);
    const formatted = `“${plain}”\n— Ask Osho`;
    try {
      await navigator.clipboard.writeText(formatted);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback for restricted clipboard contexts
      const textarea = document.createElement('textarea');
      textarea.value = formatted;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
      } finally {
        document.body.removeChild(textarea);
      }
    }
  };

  if (message.role === 'user') {
    return (
      <div className="pt-8 first:pt-2 pb-4 animate-gentle-in">
        <div className="flex justify-end">
          <div className="max-w-[85%] sm:max-w-[76%] px-5 py-3.5 rounded-2xl bg-paper-muted text-ink border border-hairline">
            <p className="font-sans text-[15px] leading-relaxed whitespace-pre-wrap">
              {message.content}
            </p>
          </div>
        </div>
      </div>
    );
  }

  const paragraphs = message.content
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <article className="py-5 sm:py-6 animate-gentle-in">
      <div className="flex items-center gap-2.5 mb-3">
        {!avatarFailed ? (
          <span className="w-8 h-8 rounded-full overflow-hidden bg-paper-muted/60 shrink-0 flex items-center justify-center">
            <img
              src={AVATAR_SRC}
              alt="Calm portrait illustration"
              referrerPolicy="no-referrer"
              onError={() => setAvatarFailed(true)}
              className="w-full h-full object-contain scale-[1.28] mix-blend-multiply"
            />
          </span>
        ) : (
          <span
            className="w-2 h-2 rounded-full bg-saffron/75 shrink-0"
            aria-hidden="true"
          />
        )}
        <span className="font-sans text-xs tracking-wide text-ink-muted">
          Osho
        </span>
      </div>

      <div className="font-serif text-[17px] sm:text-[18.5px] leading-[1.82] text-ink/95 space-y-5 max-w-[66ch]">
        {paragraphs.length === 0 && isStreaming ? (
          <p className="text-ink-muted italic flex items-center gap-1">
            Listening in silence
            <span className="streaming-cursor" aria-hidden="true" />
          </p>
        ) : (
          paragraphs.map((paragraph, idx) => {
            const isLast = idx === paragraphs.length - 1;
            return (
              <p key={idx} className="whitespace-pre-wrap">
                {renderInlineEmphasis(paragraph)}
                {isLast && isStreaming && (
                  <span className="streaming-cursor" aria-hidden="true" />
                )}
              </p>
            );
          })
        )}
      </div>

      {!isStreaming && message.content.trim().length > 0 && (
        <div className="mt-5 pt-3 border-t border-hairline flex flex-wrap items-center gap-1 sm:gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-sans text-ink-muted hover:text-ink hover:bg-paper-muted transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron/40 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-saffron" aria-hidden="true" />
                <span className="text-saffron">Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Copy</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => onOpenQuoteCard(message, relatedQuestion)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-sans text-ink-muted hover:text-ink hover:bg-paper-muted transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron/40 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Quote className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Save as Quote</span>
          </button>

          <button
            type="button"
            onClick={() => onToggleBookmark(message, relatedQuestion)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-sans transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron/40 whitespace-nowrap shrink-0 cursor-pointer ${
              isBookmarked
                ? 'text-saffron bg-saffron-soft/70 hover:bg-saffron-soft'
                : 'text-ink-muted hover:text-ink hover:bg-paper-muted'
            }`}
          >
            <Bookmark
              className="w-3.5 h-3.5"
              fill={isBookmarked ? 'currentColor' : 'none'}
              aria-hidden="true"
            />
            <span>{isBookmarked ? 'Saved' : 'Bookmark'}</span>
          </button>
        </div>
      )}
    </article>
  );
}
