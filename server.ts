import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_VOICES = new Set(['Kore', 'Zephyr', 'Puck', 'Charon', 'Fenrir']);
const VALID_SCENE_ID_RE = /^[a-zA-Z0-9_-]{1,48}$/;

interface SceneTtsRequestItem {
  id: string;
  text: string;
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please verify your API key in Settings > Secrets, or use Upload MP3 / Record Mic.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function formatReadableApiError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  try {
    const parsed = JSON.parse(raw) as { error?: { message?: string; status?: string } };
    if (parsed?.error?.message) {
      return `AI Voice Error: ${parsed.error.message}`;
    }
  } catch {
    // Not a JSON string; use raw message
  }
  return raw || 'Unable to generate AI voice narration.';
}

async function synthesizeSceneWav(
  ai: GoogleGenAI,
  text: string,
  voiceName: string,
  toneStyle: string
): Promise<string> {
  const trimmed = text.trim();
  if (!trimmed) {
    throw new Error('Scene narration text cannot be empty.');
  }

  let lastError: unknown = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: trimmed,
                speechMetadata: {
                  style: toneStyle,
                },
              } as Record<string, unknown>,
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
        },
      });

      const base64Audio =
        response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        throw new Error('The AI voice model did not return audio data.');
      }
      return base64Audio;
    } catch (err) {
      lastError = err;
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 450));
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('Failed to generate AI speech audio.');
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/tts/scenes', async (req, res) => {
    try {
      const body = req.body as {
        scenes?: SceneTtsRequestItem[];
        voiceName?: string;
        toneStyle?: string;
      };

      if (!Array.isArray(body?.scenes) || body.scenes.length === 0 || body.scenes.length > 10) {
        res.status(400).json({ error: 'Provide between 1 and 10 scenes to synthesize.' });
        return;
      }

      const voiceName =
        typeof body.voiceName === 'string' && ALLOWED_VOICES.has(body.voiceName)
          ? body.voiceName
          : 'Kore';

      const rawStyle =
        typeof body.toneStyle === 'string' && body.toneStyle.trim().length > 0
          ? body.toneStyle.trim().slice(0, 180)
          : 'Warm, articulate IELTS instructor with clear English pronunciation and calm studio pacing';

      for (const item of body.scenes) {
        if (
          !item ||
          typeof item.id !== 'string' ||
          !VALID_SCENE_ID_RE.test(item.id) ||
          typeof item.text !== 'string' ||
          item.text.trim().length === 0 ||
          item.text.length > 600
        ) {
          res.status(400).json({ error: 'Invalid scene text or scene identifier.' });
          return;
        }
      }

      const ai = getGeminiClient();

      // Generate scenes in parallel for fast turnaround
      const entries = await Promise.all(
        body.scenes.map(async (scene) => {
          const base64Wav = await synthesizeSceneWav(
            ai,
            scene.text,
            voiceName,
            rawStyle
          );
          return [scene.id, base64Wav] as const;
        })
      );

      const clips: Record<string, string> = Object.fromEntries(entries);
      res.json({ clips, mimeType: 'audio/wav', voiceName });
    } catch (err) {
      const message = formatReadableApiError(err);
      const status = message.includes('GEMINI_API_KEY') ? 503 : 500;
      res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LexiMotion studio server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
