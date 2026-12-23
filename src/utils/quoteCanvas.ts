import type { QuoteTheme } from '../types';
import { extractPlainTextForQuote } from './storage';

interface QuotePalette {
  background: string;
  secondaryBg: string;
  text: string;
  muted: string;
  accent: string;
  border: string;
}

const PALETTES: Record<QuoteTheme, QuotePalette> = {
  paper: {
    background: '#FBF9F5',
    secondaryBg: '#F4F0E8',
    text: '#1F1B18',
    muted: '#6E665E',
    accent: '#9E472A',
    border: 'rgba(31, 27, 24, 0.14)',
  },
  dusk: {
    background: '#221E1B',
    secondaryBg: '#2A2521',
    text: '#F5F0E6',
    muted: '#B5AAA0',
    accent: '#D48A6A',
    border: 'rgba(245, 240, 230, 0.14)',
  },
  saffron: {
    background: '#F5EBE3',
    secondaryBg: '#EDE0D5',
    text: '#2B2019',
    muted: '#725A4B',
    accent: '#8D3D22',
    border: 'rgba(141, 61, 34, 0.18)',
  },
};

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const paragraphs = text.split(/\n+/);
  const lines: string[] = [];

  for (let p = 0; p < paragraphs.length; p++) {
    const paragraph = paragraphs[p].trim();
    if (!paragraph) continue;

    const words = paragraph.split(/\s+/);
    let currentLine = '';

    for (const word of words) {
      const testLine = currentLine ? `${currentLine} ${word}` : word;
      if (ctx.measureText(testLine).width > maxWidth && currentLine) {
        lines.push(currentLine);
        currentLine = word;
      } else {
        currentLine = testLine;
      }
    }
    if (currentLine) {
      lines.push(currentLine);
    }

    if (p < paragraphs.length - 1) {
      lines.push('');
    }
  }

  return lines;
}

export async function downloadQuoteCardImage(options: {
  text: string;
  question?: string;
  theme: QuoteTheme;
}): Promise<void> {
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const width = 1080;
  const height = 1350;
  const paddingX = 112;
  const maxTextWidth = width - paddingX * 2;
  const palette = PALETTES[options.theme];

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Background gradient wash for archival warmth
  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, palette.background);
  grad.addColorStop(1, palette.secondaryBg);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle inner frame hairline
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 2;
  ctx.strokeRect(48, 48, width - 96, height - 96);

  // Minimal rising sun mark at top center
  const sunCenterX = width / 2;
  const sunCenterY = 170;
  ctx.beginPath();
  ctx.arc(sunCenterX, sunCenterY, 24, 0, Math.PI * 2);
  ctx.fillStyle = palette.accent;
  ctx.globalAlpha = 0.85;
  ctx.fill();
  ctx.globalAlpha = 1;

  // Subtle horizontal line under sun
  ctx.beginPath();
  ctx.moveTo(sunCenterX - 54, sunCenterY + 34);
  ctx.lineTo(sunCenterX + 54, sunCenterY + 34);
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 2;
  ctx.stroke();

  const plainText = extractPlainTextForQuote(options.text);
  const clippedQuote =
    plainText.length > 680 ? `${plainText.slice(0, 675).trim()}…` : plainText;

  // Dynamic font size so short and long quotes both feel balanced
  const fontSize =
    clippedQuote.length < 180 ? 48 : clippedQuote.length < 380 ? 38 : 31;
  const lineHeight = Math.round(fontSize * 1.6);

  ctx.font = `400 ${fontSize}px "Lora", Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = palette.text;

  const quoteLines = wrapText(ctx, clippedQuote, maxTextWidth);

  const hasQuestion = Boolean(options.question?.trim());
  let questionLines: string[] = [];
  if (hasQuestion && options.question) {
    ctx.font = `400 24px "DM Sans", -apple-system, sans-serif`;
    questionLines = wrapText(
      ctx,
      options.question.trim(),
      maxTextWidth - 80,
    ).slice(0, 2);
  }

  const questionBlockHeight = questionLines.length > 0 ? questionLines.length * 36 + 56 : 0;
  const quoteBlockHeight = quoteLines.reduce(
    (acc, line) => acc + (line === '' ? Math.round(lineHeight * 0.55) : lineHeight),
    0,
  );
  const totalContentHeight = questionBlockHeight + quoteBlockHeight;

  const contentAreaTop = 260;
  const contentAreaBottom = height - 210;
  let y = Math.max(
    contentAreaTop,
    contentAreaTop + (contentAreaBottom - contentAreaTop - totalContentHeight) / 2,
  );

  // Render optional question context
  if (questionLines.length > 0) {
    ctx.font = `400 24px "DM Sans", -apple-system, sans-serif`;
    ctx.fillStyle = palette.muted;
    for (const qLine of questionLines) {
      ctx.fillText(qLine, width / 2, y);
      y += 36;
    }
    y += 22;

    ctx.beginPath();
    ctx.moveTo(width / 2 - 24, y);
    ctx.lineTo(width / 2 + 24, y);
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.6;
    ctx.stroke();
    ctx.globalAlpha = 1;
    y += 34;
  }

  // Render quote body
  ctx.font = `400 ${fontSize}px "Lora", Georgia, serif`;
  ctx.fillStyle = palette.text;
  for (const line of quoteLines) {
    if (line === '') {
      y += Math.round(lineHeight * 0.55);
      continue;
    }
    ctx.fillText(line, width / 2, y);
    y += lineHeight;
  }

  // Footer attribution
  const footerY = height - 142;
  ctx.beginPath();
  ctx.moveTo(width / 2 - 36, footerY - 24);
  ctx.lineTo(width / 2 + 36, footerY - 24);
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.font = `500 26px "Lora", Georgia, serif`;
  ctx.fillStyle = palette.text;
  ctx.fillText('Ask Osho', width / 2, footerY);

  ctx.font = `italic 20px "Lora", Georgia, serif`;
  ctx.fillStyle = palette.muted;
  ctx.fillText('Seek, and the silence will answer.', width / 2, footerY + 38);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((result) => resolve(result), 'image/png'),
  );
  if (!blob) return;

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `ask-osho-quote-${Date.now()}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
