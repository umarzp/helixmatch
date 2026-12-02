import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AccessoryCategory, ApiDiagnosticsSnapshot, PhoneVariant } from './src/types/compatibility.ts';
import {
  classifyGeminiError,
  getGeminiDiagnostic,
  resolveSupportedGeminiModels,
  testGeminiConnection,
} from './src/server/geminiClient.ts';
import {
  identifySmartphoneVariants,
  runCompatibilityResearch,
  suggestSmartphoneModels,
} from './src/server/researchEngine.ts';
import {
  createRateLimiter,
  fetchWithSsrfGuard,
  getVerifiedImageEntry,
  sanitizeTextInput,
} from './src/server/security.ts';
import { getSerperDiagnostic, testSerperConnection } from './src/server/serperClient.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  const suggestLimiter = createRateLimiter(30, 60_000);
  const researchLimiter = createRateLimiter(12, 60_000);
  const diagLimiter = createRateLimiter(10, 60_000);

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/diagnostics', async (_req, res) => {
    if (process.env.GEMINI_API_KEY?.trim() && !getGeminiDiagnostic().activeModel) {
      try {
        await resolveSupportedGeminiModels(false);
      } catch {
        // Error already recorded in getGeminiDiagnostic()
      }
    }

    const snapshot: ApiDiagnosticsSnapshot = {
      gemini: getGeminiDiagnostic(),
      serper: getSerperDiagnostic(),
      optionalGoogleCseConfigured: Boolean(
        process.env.GOOGLE_CSE_API_KEY?.trim() && process.env.GOOGLE_CSE_CX?.trim()
      ),
    };
    res.json(snapshot);
  });

  app.post('/api/diagnostics/test', diagLimiter, async (_req, res) => {
    const [gemini, serper] = await Promise.all([
      testGeminiConnection(),
      testSerperConnection(),
    ]);
    const snapshot: ApiDiagnosticsSnapshot = {
      gemini,
      serper,
      optionalGoogleCseConfigured: Boolean(
        process.env.GOOGLE_CSE_API_KEY?.trim() && process.env.GOOGLE_CSE_CX?.trim()
      ),
    };
    res.json(snapshot);
  });

  app.get('/api/suggest', suggestLimiter, async (req, res) => {
    const query = sanitizeTextInput(req.query.q, 80);
    if (query.length < 2) {
      res.json({ suggestions: [] });
      return;
    }

    try {
      const suggestions = await suggestSmartphoneModels(query);
      res.json({ suggestions });
    } catch (err) {
      const classified = classifyGeminiError(err);
      res.status(classified.statusCode).json({
        error: { code: classified.code, message: classified.message },
      });
    }
  });

  app.post('/api/variants', researchLimiter, async (req, res) => {
    const query = sanitizeTextInput(req.body?.query, 100);
    if (query.length < 2) {
      res.status(400).json({
        error: {
          code: 'INVALID_INPUT',
          message: 'Please enter a smartphone brand and model name.',
        },
      });
      return;
    }

    try {
      const result = await identifySmartphoneVariants(query);
      res.json(result);
    } catch (err) {
      const classified = classifyGeminiError(err);
      res.status(classified.statusCode).json({
        error: { code: classified.code, message: classified.message },
      });
    }
  });

  app.post('/api/compatibility/stream', researchLimiter, async (req, res) => {
    const rawVariant = req.body?.variant as Partial<PhoneVariant> | undefined;
    const rawCategory = req.body?.accessoryCategory;

    if (
      !rawVariant ||
      typeof rawVariant.brand !== 'string' ||
      typeof rawVariant.modelName !== 'string' ||
      (rawCategory !== 'BACK_CASE' && rawCategory !== 'SCREEN_GUARD')
    ) {
      res.status(400).json({
        error: {
          code: 'INVALID_REQUEST',
          message: 'A valid smartphone variant and accessory category are required.',
        },
      });
      return;
    }

    const variant: PhoneVariant = {
      id: sanitizeTextInput(rawVariant.id, 100) || 'selected-variant',
      brand: sanitizeTextInput(rawVariant.brand, 50),
      modelName: sanitizeTextInput(rawVariant.modelName, 80),
      fullName:
        sanitizeTextInput(rawVariant.fullName, 120) ||
        `${sanitizeTextInput(rawVariant.brand, 50)} ${sanitizeTextInput(rawVariant.modelName, 80)}`,
      releaseYear: sanitizeTextInput(rawVariant.releaseYear, 20) || 'Unknown',
      network: sanitizeTextInput(rawVariant.network, 20) || 'Unknown',
      region: sanitizeTextInput(rawVariant.region, 40) || 'Global',
      modelNumber: sanitizeTextInput(rawVariant.modelNumber, 40) || 'Unknown',
      alternativeNames: Array.isArray(rawVariant.alternativeNames)
        ? rawVariant.alternativeNames.slice(0, 8).map((n) => sanitizeTextInput(n, 60)).filter(Boolean)
        : [],
      marketPriority: rawVariant.marketPriority === 'INDIA' ? 'INDIA' : 'WORLDWIDE',
    };

    const accessoryCategory: AccessoryCategory = rawCategory;

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    let closed = false;
    res.on('close', () => {
      if (!res.writableEnded) {
        closed = true;
      }
    });

    const sendEvent = (payload: unknown) => {
      if (closed || res.writableEnded) return;
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    };

    try {
      const result = await runCompatibilityResearch(variant, accessoryCategory, (event) => {
        sendEvent(event);
      });
      sendEvent({ type: 'result', data: result });
    } catch (err) {
      const classified = classifyGeminiError(err);
      sendEvent({
        type: 'error',
        error: {
          code: classified.code,
          message: classified.message,
        },
      });
    } finally {
      if (!res.writableEnded) {
        res.end();
      }
    }
  });

  // Strict token-gated image proxy so verified discovered phone photos load cleanly without hotlink blocks
  app.get('/api/image-proxy', async (req, res) => {
    const token = typeof req.query.token === 'string' ? req.query.token : '';
    const entry = getVerifiedImageEntry(token);
    if (!entry) {
      res.status(404).send('Image not found');
      return;
    }

    const fetched = await fetchWithSsrfGuard(entry.url, {
      method: 'GET',
      timeoutMs: 6000,
      maxBytes: 5 * 1024 * 1024,
      headers: {
        Accept: 'image/avif,image/webp,image/apng,image/jpeg,image/png,*/*;q=0.8',
        ...(entry.referer ? { Referer: entry.referer } : {}),
      },
    });

    if (!fetched || !fetched.response.ok) {
      res.status(502).send('Image unavailable');
      return;
    }

    const contentType = fetched.response.headers.get('content-type')?.toLowerCase() || '';
    if (!contentType.startsWith('image/') || contentType.includes('svg')) {
      res.status(415).send('Unsupported image type');
      return;
    }

    const buffer = Buffer.from(await fetched.response.arrayBuffer());
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'private, max-age=3600');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(buffer);
  });

  return app;
}

async function startServer() {
  const app = createApp();

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`HelixMatch server running at http://localhost:${PORT}`);
  });
}

if (!process.env.VERCEL) startServer().catch((err) => {
  console.error('Failed to start HelixMatch server:', err);
  process.exit(1);
});
