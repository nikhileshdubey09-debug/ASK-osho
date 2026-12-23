import { useEffect, useState } from 'react';
import { Bookmark, Check, Copy, Download, X } from 'lucide-react';
import type { QuoteTheme } from '../types';
import { downloadQuoteCardImage } from '../utils/quoteCanvas';
import { extractPlainTextForQuote } from '../utils/storage';

interface QuoteCardModalProps {
  text: string;
  question?: string;
  isSaved: boolean;
  onToggleSave: () => void;
  onClose: () => void;
}

const THEME_OPTIONS: Array<{
  id: QuoteTheme;
  label: string;
  cardClass: string;
  textClass: string;
  mutedClass: string;
  borderClass: string;
  accentDotClass: string;
  swatchClass: string;
}> = [
  {
    id: 'paper',
    label: 'Warm Paper',
    cardClass: 'bg-[#FBF9F5]',
    textClass: 'text-[#1F1B18]',
    mutedClass: 'text-[#6E665E]',
    borderClass: 'border-[#1F1B18]/12',
    accentDotClass: 'bg-[#9E472A]',
    swatchClass: 'bg-[#FBF9F5] border-[#1F1B18]/20',
  },
  {
    id: 'dusk',
    label: 'Dusk Charcoal',
    cardClass: 'bg-[#221E1B]',
    textClass: 'text-[#F5F0E6]',
    mutedClass: 'text-[#B5AAA0]',
    borderClass: 'border-[#F5F0E6]/14',
    accentDotClass: 'bg-[#D48A6A]',
    swatchClass: 'bg-[#221E1B] border-[#221E1B]',
  },
  {
    id: 'saffron',
    label: 'Saffron Mist',
    cardClass: 'bg-[#F5EBE3]',
    textClass: 'text-[#2B2019]',
    mutedClass: 'text-[#725A4B]',
    borderClass: 'border-[#8D3D22]/18',
    accentDotClass: 'bg-[#8D3D22]',
    swatchClass: 'bg-[#EAD6C7] border-[#8D3D22]/25',
  },
];

export function QuoteCardModal({
  text,
  question,
  isSaved,
  onToggleSave,
  onClose,
}: QuoteCardModalProps) {
  const [theme, setTheme] = useState<QuoteTheme>('paper');
  const [includeQuestion, setIncludeQuestion] = useState(Boolean(question));
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const activeTheme =
    THEME_OPTIONS.find((item) => item.id === theme) ?? THEME_OPTIONS[0];
  const plainQuote = extractPlainTextForQuote(text);
  const previewQuote =
    plainQuote.length > 420 ? `${plainQuote.slice(0, 415).trim()}…` : plainQuote;

  const handleCopyText = async () => {
    const content =
      includeQuestion && question
        ? `“${plainQuote}”\n\n— Ask Osho\nIn response to: ${question}`
        : `“${plainQuote}”\n— Ask Osho`;
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await downloadQuoteCardImage({
        text: plainQuote,
        question: includeQuestion ? question : undefined,
        theme,
      });
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-ink/35 backdrop-blur-[2px] animate-gentle-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="quote-modal-title"
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-paper border border-hairline shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-hairline">
          <h2
            id="quote-modal-title"
            className="font-serif text-lg font-medium text-ink"
          >
            Save as Quote
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quote preview"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-ink-muted hover:text-ink hover:bg-paper-muted transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Preview canvas */}
        <div className="p-6 bg-paper-muted/70 flex items-center justify-center">
          <div
            className={`w-full max-w-[360px] rounded-xl border p-7 sm:p-8 transition-colors duration-200 shadow-sm ${activeTheme.cardClass} ${activeTheme.borderClass}`}
          >
            <div className="flex flex-col items-center text-center">
              <span
                className={`w-4 h-4 rounded-full mb-3 opacity-85 ${activeTheme.accentDotClass}`}
                aria-hidden="true"
              />
              <div
                className={`w-10 h-px mb-6 border-t ${activeTheme.borderClass}`}
                aria-hidden="true"
              />

              {includeQuestion && question && (
                <>
                  <p
                    className={`font-sans text-xs leading-relaxed mb-3 line-clamp-2 ${activeTheme.mutedClass}`}
                  >
                    {question}
                  </p>
                  <div
                    className={`w-5 h-px mb-4 border-t ${activeTheme.borderClass}`}
                    aria-hidden="true"
                  />
                </>
              )}

              <p
                className={`font-serif text-[15px] leading-[1.7] whitespace-pre-line ${activeTheme.textClass}`}
              >
                {previewQuote}
              </p>

              <div
                className={`w-8 h-px my-6 border-t ${activeTheme.borderClass}`}
                aria-hidden="true"
              />

              <p className={`font-serif text-sm font-medium ${activeTheme.textClass}`}>
                Ask Osho
              </p>
              <p className={`font-serif italic text-[11px] mt-0.5 ${activeTheme.mutedClass}`}>
                Seek, and the silence will answer.
              </p>
            </div>
          </div>
        </div>

        {/* Controls */}
        <div className="px-6 py-4 space-y-4 border-t border-hairline">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {THEME_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setTheme(option.id)}
                  className={`inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs border transition-colors cursor-pointer ${
                    theme === option.id
                      ? 'border-saffron/50 bg-paper-muted text-ink font-medium'
                      : 'border-hairline text-ink-muted hover:text-ink'
                  }`}
                >
                  <span
                    className={`w-3 h-3 rounded-full border ${option.swatchClass}`}
                    aria-hidden="true"
                  />
                  <span>{option.label}</span>
                </button>
              ))}
            </div>

            {question && (
              <label className="inline-flex items-center gap-2 text-xs text-ink-secondary cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeQuestion}
                  onChange={(e) => setIncludeQuestion(e.target.checked)}
                  className="accent-saffron rounded"
                />
                <span>Include question</span>
              </label>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownload}
              disabled={downloading}
              className="flex-1 min-w-[140px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-saffron hover:bg-saffron-hover text-paper text-sm font-medium transition-colors duration-150 disabled:opacity-60 cursor-pointer"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>{downloading ? 'Preparing…' : 'Download Image'}</span>
            </button>

            <button
              type="button"
              onClick={handleCopyText}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-paper-muted hover:bg-linen border border-hairline text-sm font-medium text-ink transition-colors duration-150 cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 text-saffron" aria-hidden="true" />
                  <span className="text-saffron">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" aria-hidden="true" />
                  <span>Copy</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onToggleSave}
              className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border text-sm font-medium transition-colors duration-150 cursor-pointer ${
                isSaved
                  ? 'bg-saffron-soft border-saffron/30 text-saffron'
                  : 'bg-paper-muted hover:bg-linen border-hairline text-ink'
              }`}
            >
              <Bookmark
                className="w-4 h-4"
                fill={isSaved ? 'currentColor' : 'none'}
                aria-hidden="true"
              />
              <span>{isSaved ? 'Saved' : 'Save'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
