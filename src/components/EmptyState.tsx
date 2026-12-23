import { useState } from 'react';
import { ArrowUpRight } from 'lucide-react';

const STARTER_QUESTIONS = [
  'How do I stop overthinking?',
  'What is the meaning of love?',
  'How can I find inner peace?',
  'Why do I fear failure?',
];

const PORTRAIT_SRC = '/src/assets/images/serene_sage_portrait_1798012650153.jpg';

interface EmptyStateProps {
  onSelectQuestion: (question: string) => void;
  disabled?: boolean;
}

export function EmptyState({ onSelectQuestion, disabled = false }: EmptyStateProps) {
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <div className="flex flex-col items-center justify-center min-h-[calc(100%-1rem)] px-6 py-10 sm:py-14 text-center animate-gentle-in">
      {/* Calm serene sage portrait focal anchor */}
      <div className="w-36 h-36 sm:w-44 sm:h-44 mb-6 flex items-center justify-center select-none">
        {!imageFailed ? (
          <img
            src={PORTRAIT_SRC}
            alt="Calm watercolor illustration of a meditating mystic sage"
            referrerPolicy="no-referrer"
            onError={() => setImageFailed(true)}
            className="w-full h-full object-contain mix-blend-multiply opacity-95"
          />
        ) : (
          <div
            aria-hidden="true"
            className="w-24 h-24 rounded-full bg-saffron/15 flex items-center justify-center border border-saffron/20"
          >
            <div className="w-8 h-8 rounded-full bg-saffron/70" />
          </div>
        )}
      </div>

      <h1
        className="font-serif text-4xl sm:text-5xl font-normal tracking-tight text-ink"
        style={{ textWrap: 'balance' }}
      >
        Ask Osho
      </h1>

      <p className="mt-3 font-serif italic text-base sm:text-lg text-ink-secondary max-w-md">
        Seek, and the silence will answer.
      </p>

      <div
        className="w-12 h-px bg-hairline-strong my-8"
        aria-hidden="true"
      />

      <p className="text-xs tracking-wide text-ink-muted mb-4">
        Type any question below, or try an optional quick start
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-xl">
        {STARTER_QUESTIONS.map((question) => (
          <button
            key={question}
            type="button"
            disabled={disabled}
            onClick={() => onSelectQuestion(question)}
            className="group flex items-center justify-between gap-3 text-left px-4 py-3.5 rounded-xl bg-paper-muted/75 hover:bg-linen border border-hairline hover:border-hairline-strong text-ink transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron/40 disabled:opacity-50 cursor-pointer"
          >
            <span className="text-sm font-normal leading-snug text-ink/90 group-hover:text-ink">
              {question}
            </span>
            <ArrowUpRight
              className="w-4 h-4 shrink-0 text-ink-muted/70 group-hover:text-saffron transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
              aria-hidden="true"
            />
          </button>
        ))}
      </div>
    </div>
  );
}
