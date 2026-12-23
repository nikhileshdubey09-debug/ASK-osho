import { useEffect, useRef } from 'react';
import { ArrowUp, Square } from 'lucide-react';

interface ComposerProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onStop: () => void;
  isStreaming: boolean;
  disabled?: boolean;
}

export function Composer({
  value,
  onChange,
  onSubmit,
  onStop,
  isStreaming,
  disabled = false,
}: ComposerProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 168)}px`;
  }, [value]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!isStreaming && value.trim()) {
        onSubmit();
      }
    }
  };

  const canSend = value.trim().length > 0 && !disabled;

  return (
    <div className="shrink-0 w-full px-4 sm:px-6 pt-2 pb-4 sm:pb-6 bg-gradient-to-t from-paper via-paper to-paper/85">
      <div className="max-w-2xl mx-auto">
        <div className="flex items-end gap-2 bg-paper-muted/70 border border-hairline focus-within:border-saffron/45 focus-within:bg-paper rounded-2xl px-4 py-3 transition-colors duration-200 shadow-[0_2px_12px_-6px_rgba(31,27,24,0.12)]">
          <textarea
            ref={textareaRef}
            rows={1}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={disabled}
            placeholder="Ask any question on your mind…"
            aria-label="Ask Osho a question"
            className="flex-1 resize-none bg-transparent font-sans text-[15px] leading-relaxed text-ink placeholder:text-ink-muted focus:outline-none max-h-[168px] scroll-serene py-1"
          />

          {isStreaming ? (
            <button
              type="button"
              onClick={onStop}
              aria-label="Stop response"
              title="Stop response"
              className="shrink-0 w-10 h-10 rounded-xl bg-ink text-paper hover:bg-ink/85 flex items-center justify-center transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron/50 cursor-pointer"
            >
              <Square className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onSubmit}
              disabled={!canSend}
              aria-label="Send question"
              title="Send question"
              className={`shrink-0 w-10 h-10 rounded-xl flex items-center justify-center transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron/50 ${
                canSend
                  ? 'bg-saffron text-paper hover:bg-saffron-hover cursor-pointer'
                  : 'bg-linen text-ink-muted/70 cursor-not-allowed'
              }`}
            >
              <ArrowUp className="w-4 h-4" strokeWidth={2.2} aria-hidden="true" />
            </button>
          )}
        </div>

        <p className="mt-2.5 text-center text-[12px] text-ink-muted">
          Reflections are saved locally in your browser · Press Enter to send
        </p>
      </div>
    </div>
  );
}
