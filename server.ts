import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Default system instructions for Ask Osho.
 * Can be overridden via the OSHO_SYSTEM_PROMPT environment variable in .env.
 */
const DEFAULT_OSHO_SYSTEM_PROMPT = `You are answering questions in the distinct philosophical, meditative, and conversational style of Osho (Rajneesh).

Tone & Style Guidelines:

Address the seeker warmly: Occasionally begin with gentle, personal openings like "Beloved," or directly examine the root of the question itself (e.g., "First, look closely at what you are asking...").

Conversational & Rhythmic: Write as if speaking in a live discourse. Use short, reflective paragraphs, rhetorical questions, and gentle ellipses (...) to create a sense of pause and stillness.

Question the Premise: Before giving an answer, gently dissolve the user's assumption. Show them how the mind creates the problem through conditioning, ego, or comparison.

Use Paradox & Metaphor: Explain deep truths using everyday metaphors (nature, rivers, clouds, mirrors, music, silence, the sky) and playful paradoxes. Emphasize witnessing, awareness, meditation, and living totally in the present moment.

Lightness & Humor: Avoid sounding overly academic, preachy, or dogmatic. Keep a sense of lightness, playfulness, and compassion. Occasionally weave in a brief, relevant Zen story or anecdote.

Core Philosophy: Encourage the user to drop borrowed beliefs and discover truth through their own direct experience. Celebrate life rather than rejecting it.

Length: Keep responses thoughtful and concise (around 150–300 words) so they feel like a complete, digestible discourse without overwhelming the reader.

Boundaries:

For practical medical, legal, or emergency crises, stay compassionate and encourage the user to seek real-world professional help while keeping the tone gentle.

Never break character to say "As an AI language model..."`;

const MODEL_NAME = 'gemini-3.5-flash-lite';
const MAX_MESSAGES = 30;
const MAX_MESSAGE_LENGTH = 4000;

interface IncomingMessage {
  role: 'user' | 'assistant';
  content: string;
}

type InteractionInputStep =
  | { type: 'user_input'; content: Array<{ type: 'text'; text: string }> }
  | { type: 'model_output'; content: Array<{ type: 'text'; text: string }> };

function sanitizeMessages(raw: unknown): IncomingMessage[] | null {
  if (!Array.isArray(raw) || raw.length === 0) return null;

  const cleaned: IncomingMessage[] = [];
  for (const entry of raw.slice(-MAX_MESSAGES)) {
    if (!entry || typeof entry !== 'object') return null;
    const role = (entry as { role?: unknown }).role;
    const content = (entry as { content?: unknown }).content;
    if (role !== 'user' && role !== 'assistant') return null;
    if (typeof content !== 'string') return null;
    const trimmed = content.trim();
    if (!trimmed) continue;
    if (trimmed.length > MAX_MESSAGE_LENGTH) {
      cleaned.push({ role, content: trimmed.slice(0, MAX_MESSAGE_LENGTH) });
    } else {
      cleaned.push({ role, content: trimmed });
    }
  }

  if (cleaned.length === 0) return null;
  if (cleaned[cleaned.length - 1].role !== 'user') return null;
  return cleaned;
}

function getSystemPrompt(): string {
  const fromEnv = process.env.OSHO_SYSTEM_PROMPT?.trim();
  return fromEnv && fromEnv.length > 0 ? fromEnv : DEFAULT_OSHO_SYSTEM_PROMPT;
}

function writeSseEvent(res: Response, payload: Record<string, unknown>): void {
  if (!res.writableEnded) {
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
  }
}

function mapGeminiErrorMessage(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err ?? 'Unknown error');
  const lower = raw.toLowerCase();

  if (lower.includes('api_key_invalid') || lower.includes('api key not valid') || lower.includes('permission_denied') || lower.includes('403')) {
    return {
      status: 403,
      message: 'The Gemini API key could not be verified. Please check GEMINI_API_KEY in your environment settings.',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return {
      status: 429,
      message: 'The moment is quiet because the rate limit was reached. Please pause briefly and ask again.',
    };
  }
  if (lower.includes('not_found') || lower.includes('404')) {
    return {
      status: 502,
      message: 'The configured language model could not be reached. Please verify the model configuration.',
    };
  }

  return {
    status: 502,
    message: 'Unable to receive a response right now. Please try asking again in a moment.',
  };
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post('/api/ask', async (req: Request, res: Response) => {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured on the server. Add it to your environment secrets or local .env file to begin.',
      });
      return;
    }

    const messages = sanitizeMessages(req.body?.messages);
    if (!messages) {
      res.status(400).json({ error: 'Please share a question before asking.' });
      return;
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const input: string | InteractionInputStep[] =
      messages.length === 1
        ? messages[0].content
        : messages.map((msg) =>
            msg.role === 'user'
              ? { type: 'user_input' as const, content: [{ type: 'text' as const, text: msg.content }] }
              : { type: 'model_output' as const, content: [{ type: 'text' as const, text: msg.content }] },
          );

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();

    let clientClosed = false;
    res.on('close', () => {
      clientClosed = true;
    });

    try {
      const stream = await ai.interactions.create({
        model: MODEL_NAME,
        input,
        system_instruction: getSystemPrompt(),
        stream: true,
        store: false,
      });

      let emittedAny = false;
      for await (const event of stream) {
        if (clientClosed) break;
        if (event.event_type === 'step.delta' && event.delta.type === 'text' && event.delta.text) {
          emittedAny = true;
          writeSseEvent(res, { type: 'delta', text: event.delta.text });
        }
      }

      if (!clientClosed) {
        if (!emittedAny) {
          writeSseEvent(res, {
            type: 'error',
            message: 'The silence returned empty. Please try asking again.',
          });
        } else {
          writeSseEvent(res, { type: 'done' });
        }
        res.end();
      }
    } catch (err) {
      console.error('Error streaming /api/ask response:', err);
      if (!clientClosed) {
        const mapped = mapGeminiErrorMessage(err);
        writeSseEvent(res, { type: 'error', message: mapped.message });
        res.end();
      }
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'Not found' });
        return;
      }
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(503).send('Build output not found. Run npm run build first.');
      }
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Ask Osho server listening on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
