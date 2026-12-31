import express from 'express';
import type { Request, Response } from 'express';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

// Standard module-scope client for text correction & health check
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// Dedicated v1beta client for gemini-3.5-transcribe audio transcription
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

type LanguageOption = 'auto' | 'english' | 'hinglish' | 'hindi';

const ALLOWED_LANGUAGES = new Set<LanguageOption>(['auto', 'english', 'hinglish', 'hindi']);
const ALLOWED_AUDIO_MIMES = new Set([
  'audio/webm',
  'audio/webm;codecs=opus',
  'audio/wav',
  'audio/x-wav',
  'audio/mp3',
  'audio/mpeg',
  'audio/mp4',
  'audio/ogg',
  'audio/ogg;codecs=opus',
  'audio/flac',
]);

function normalizeMimeType(raw?: string): string {
  if (!raw || typeof raw !== 'string') return 'audio/webm';
  const base = raw.split(';')[0].trim().toLowerCase();
  if (ALLOWED_AUDIO_MIMES.has(raw.trim().toLowerCase()) || ALLOWED_AUDIO_MIMES.has(base)) {
    return base === 'audio/x-wav' ? 'audio/wav' : base;
  }
  return 'audio/webm';
}

function formatApiError(err: unknown): { status: number; code: string; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();

  if (
    !process.env.GEMINI_API_KEY ||
    lower.includes('api key not valid') ||
    lower.includes('invalid api key') ||
    lower.includes('api_key_invalid') ||
    lower.includes('unauthenticated') ||
    lower.includes('401') ||
    lower.includes('403')
  ) {
    return {
      status: 401,
      code: 'AUTH_ERROR',
      message: 'API key is missing or invalid. Switch to Offline mode or check server configuration.',
    };
  }
  if (lower.includes('429') || lower.includes('quota') || lower.includes('resource_exhausted') || lower.includes('rate limit')) {
    return {
      status: 429,
      code: 'QUOTA_ERROR',
      message: 'Free usage limit reached. Wait a moment or switch to Offline mode.',
    };
  }
  if (lower.includes('enotfound') || lower.includes('fetch failed') || lower.includes('network') || lower.includes('econnreset')) {
    return {
      status: 503,
      code: 'NETWORK_ERROR',
      message: 'Could not reach the speech service. Check your internet connection or switch to Offline mode.',
    };
  }
  return {
    status: 500,
    code: 'SERVER_ERROR',
    message: msg.length > 180 ? msg.slice(0, 180) + '...' : msg || 'Request failed. Please try again.',
  };
}

function buildTranscriptionInstruction(language: LanguageOption): string {
  switch (language) {
    case 'english':
      return [
        'Transcribe this audio verbatim with maximum accuracy.',
        'The speaker may have an Indian English accent and may speak quickly in long connected sentences.',
        'Preserve every spoken word, name, number, date, and technical term exactly as heard.',
        'Do NOT invent, summarize, translate, or add words the speaker did not say.',
        'Return only the raw transcript text with no commentary or quotes.',
      ].join(' ');
    case 'hinglish':
      return [
        'Transcribe this Hindi-English mixed (Hinglish) audio verbatim with maximum accuracy.',
        'Write ALL Hindi words strictly in Roman/Latin letters (example: "aaj main office ja raha hoon") and keep English words, names, numbers, dates, and technical terms in English spelling.',
        'Do NOT translate Hindi into English and do NOT use Devanagari script.',
        'Preserve fillers like "um", "uh", and accidental repeated words verbatim so raw text stays honest.',
        'Return only the raw transcript text with no commentary or quotes.',
      ].join(' ');
    case 'hindi':
      return [
        'Transcribe this Hindi audio verbatim with maximum accuracy strictly in Devanagari script (हिंदी लिपि).',
        'Preserve numbers, dates, proper names, and any spoken English technical words faithfully.',
        'Do NOT translate into English and do NOT add words that were not spoken.',
        'Return only the raw transcript text with no commentary or quotes.',
      ].join(' ');
    case 'auto':
    default:
      return [
        'Transcribe this audio verbatim with maximum accuracy.',
        'Auto-detect the spoken language: if English (including Indian English accent), write English; if Hindi + English mixed (Hinglish), write Hindi words in Roman letters and keep English words as English; if pure Hindi, write Devanagari script.',
        'Handle fast speech and long sentences carefully. Preserve every word, filler, name, number, date, and technical word.',
        'Do NOT invent, summarize, translate, or add words. Return only the raw transcript text.',
      ].join(' ');
  }
}

function buildCorrectionInstruction(
  language: LanguageOption,
  options: {
    punctuation?: boolean;
    capitalization?: boolean;
    removeFillers?: boolean;
    preserveEntities?: boolean;
  }
): string {
  const rules: string[] = [
    'You are Alex, a strict voice-typing proofreader.',
    'Clean up the provided RAW TRANSCRIPT while obeying every strict rule:',
    '1. NEVER add new words, ideas, or explanations the speaker did not say.',
    '2. NEVER change the meaning, tense, or tone.',
  ];

  if (options.preserveEntities !== false) {
    rules.push('3. NEVER alter proper names, numbers, dates, times, amounts, or technical terms.');
  }
  if (options.removeFillers !== false) {
    rules.push('4. Remove filler words ("um", "uh", "er", "ah", "you know", "matlab" only when pure filler) and accidental immediate word repeats (e.g. "the the" -> "the", "main main" -> "main").');
  } else {
    rules.push('4. Keep filler words and repeated words as spoken.');
  }
  if (options.punctuation !== false) {
    rules.push('5. Fix punctuation (commas, periods, question marks, or Devanagari danda "।" for pure Hindi).');
  } else {
    rules.push('5. Do not add or change punctuation.');
  }
  if (options.capitalization !== false) {
    rules.push('6. Fix sentence and proper-noun capitalization (for Roman script languages).');
  } else {
    rules.push('6. Do not change letter casing.');
  }

  if (language === 'hinglish') {
    rules.push('7. Keep Hinglish strictly in Roman letters. Do not convert to Devanagari or translate Hindi to English.');
  } else if (language === 'hindi') {
    rules.push('7. Keep Hindi strictly in Devanagari script.');
  }

  rules.push('8. Output ONLY the cleaned text with no prefix, quotes, or markdown. If no edits are needed, return the exact original text unchanged.');
  return rules.join('\n');
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/status', (_req: Request, res: Response) => {
    res.json({
      serverConfigured: Boolean(process.env.GEMINI_API_KEY),
      onlineTranscribeModelDefault: 'gemini-3.5-transcribe',
      onlineCorrectModelDefault: 'gemini-3.5-flash-lite',
      desktopBuildAvailable: false,
    });
  });

  app.post('/api/test-connection', async (_req: Request, res: Response) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(401).json({
        ok: false,
        code: 'AUTH_ERROR',
        message: 'Server API key is not configured.',
      });
      return;
    }

    try {
      const result = await ai.interactions.create({
        model: 'gemini-helium',
        input: 'Reply with exactly: OK',
      });
      const text = (result.output_text || '').trim();
      res.json({ ok: true, model: 'gemini-helium', reply: text || 'OK' });
    } catch (err) {
      const mapped = formatApiError(err);
      res.status(mapped.status).json({ ok: false, code: mapped.code, message: mapped.message });
    }
  });

  app.post('/api/transcribe', async (req: Request, res: Response) => {
    const { audioBase64, mimeType, language, model } = req.body ?? {};

    if (!audioBase64 || typeof audioBase64 !== 'string') {
      res.status(400).json({ code: 'BAD_REQUEST', message: 'Missing audio data.' });
      return;
    }

    if (audioBase64.length > 22_000_000) {
      res.status(413).json({ code: 'PAYLOAD_TOO_LARGE', message: 'Recording is too large. Keep clips under a few minutes.' });
      return;
    }

    const lang: LanguageOption = ALLOWED_LANGUAGES.has(language) ? language : 'auto';
    const cleanMime = normalizeMimeType(mimeType);
    const chosenModel =
      typeof model === 'string' && model.trim().length > 0 && model.trim().length < 80
        ? model.trim()
        : 'gemini-3.5-transcribe';

    if (!process.env.GEMINI_API_KEY) {
      res.status(401).json({
        code: 'AUTH_ERROR',
        message: 'Online speech API is not configured on the server. Switch to Offline mode or configure GEMINI_API_KEY.',
      });
      return;
    }

    try {
      const interaction = await audioAi.interactions.create({
        model: chosenModel,
        input: [
          {
            type: 'audio',
            data: audioBase64,
            mime_type: cleanMime,
          },
          {
            type: 'text',
            text: buildTranscriptionInstruction(lang),
          },
        ],
      });

      const rawText = (interaction.output_text || '').trim();
      if (!rawText) {
        res.status(422).json({
          code: 'EMPTY_AUDIO',
          message: 'No clear speech was detected. Try speaking closer to the microphone.',
        });
        return;
      }

      res.json({ rawText, model: chosenModel });
    } catch (err) {
      console.error('Transcription error:', err);
      const mapped = formatApiError(err);
      res.status(mapped.status).json({ code: mapped.code, message: mapped.message });
    }
  });

  // Single streaming endpoint: eliminates the second browser<->server round-trip
  // and flushes rawText immediately while AI correction runs.
  app.post('/api/dictate', async (req: Request, res: Response) => {
    const {
      audioBase64,
      mimeType,
      language,
      transcribeModel,
      correctionModel,
      runCorrection,
      options,
    } = req.body ?? {};

    if (!audioBase64 || typeof audioBase64 !== 'string') {
      res.status(400).json({ code: 'BAD_REQUEST', message: 'Missing audio data.' });
      return;
    }

    if (audioBase64.length > 22_000_000) {
      res.status(413).json({ code: 'PAYLOAD_TOO_LARGE', message: 'Recording is too large. Keep clips under a few minutes.' });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(401).json({
        code: 'AUTH_ERROR',
        message: 'Online speech API is not configured on the server. Switch to Offline mode or configure GEMINI_API_KEY.',
      });
      return;
    }

    const lang: LanguageOption = ALLOWED_LANGUAGES.has(language) ? language : 'auto';
    const cleanMime = normalizeMimeType(mimeType);
    const tModel =
      typeof transcribeModel === 'string' && transcribeModel.trim().length > 0 && transcribeModel.trim().length < 80
        ? transcribeModel.trim()
        : 'gemini-3.5-transcribe';
    const cModel =
      typeof correctionModel === 'string' && correctionModel.trim().length > 0 && correctionModel.trim().length < 80
        ? correctionModel.trim()
        : 'gemini-3.5-flash-lite';

    res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const writeEvent = (payload: Record<string, unknown>) => {
      if (!res.writableEnded) {
        res.write(`${JSON.stringify(payload)}\n`);
      }
    };

    try {
      // Stage 1: Fast speech-to-text transcription
      const transcribeRes = await audioAi.interactions.create({
        model: tModel,
        input: [
          {
            type: 'audio',
            data: audioBase64,
            mime_type: cleanMime,
          },
          {
            type: 'text',
            text: buildTranscriptionInstruction(lang),
          },
        ],
      });

      const rawText = (transcribeRes.output_text || '').trim();
      if (!rawText) {
        writeEvent({
          type: 'error',
          code: 'EMPTY_AUDIO',
          message: 'No clear speech was detected. Try speaking closer to the microphone.',
        });
        res.end();
        return;
      }

      // Immediately flush raw transcript so the user sees text right away
      writeEvent({ type: 'raw', rawText, model: tModel });

      // Stage 2: Strict no-added-words AI correction inside the same connection
      if (runCorrection) {
        try {
          const sysPrompt = buildCorrectionInstruction(lang, {
            punctuation: options?.punctuation,
            capitalization: options?.capitalization,
            removeFillers: options?.removeFillers,
            preserveEntities: options?.preserveEntities,
          });

          const correctRes = await ai.interactions.create({
            model: cModel,
            input: `${sysPrompt}\n\nRAW:\n${rawText}`,
          });

          const correctedText = (correctRes.output_text || '').trim() || rawText;
          writeEvent({
            type: 'corrected',
            correctedText,
            unchanged: correctedText === rawText,
            model: cModel,
          });
        } catch (corrErr) {
          console.error('Correction error in /api/dictate:', corrErr);
          const mapped = formatApiError(corrErr);
          writeEvent({
            type: 'corrected',
            correctedText: rawText,
            unchanged: true,
            warning: mapped.message,
          });
        }
      }

      writeEvent({ type: 'done' });
      res.end();
    } catch (err) {
      console.error('Dictate stream error:', err);
      const mapped = formatApiError(err);
      writeEvent({ type: 'error', code: mapped.code, message: mapped.message });
      res.end();
    }
  });

  app.post('/api/correct', async (req: Request, res: Response) => {
    const { rawText, language, model, options } = req.body ?? {};

    if (typeof rawText !== 'string' || !rawText.trim()) {
      res.status(400).json({ code: 'BAD_REQUEST', message: 'Missing raw text to correct.' });
      return;
    }

    const lang: LanguageOption = ALLOWED_LANGUAGES.has(language) ? language : 'auto';
    const chosenModel =
      typeof model === 'string' && model.trim().length > 0 && model.trim().length < 80
        ? model.trim()
        : 'gemini-3.5-flash-lite';

    if (!process.env.GEMINI_API_KEY) {
      res.status(401).json({
        code: 'AUTH_ERROR',
        message: 'Online AI correction is not configured on the server. Switch to Offline mode.',
      });
      return;
    }

    try {
      const sysPrompt = buildCorrectionInstruction(lang, {
        punctuation: options?.punctuation,
        capitalization: options?.capitalization,
        removeFillers: options?.removeFillers,
        preserveEntities: options?.preserveEntities,
      });

      const interaction = await ai.interactions.create({
        model: chosenModel,
        input: `${sysPrompt}\n\nRAW TRANSCRIPT:\n${rawText.trim()}`,
      });

      const correctedText = (interaction.output_text || '').trim() || rawText.trim();
      const unchanged = correctedText === rawText.trim();

      res.json({
        correctedText,
        model: chosenModel,
        unchanged,
      });
    } catch (err) {
      console.error('Correction error:', err);
      const mapped = formatApiError(err);
      res.status(mapped.status).json({ code: mapped.code, message: mapped.message });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Alex server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Alex server:', err);
  process.exit(1);
});
