import { GoogleGenAI, type GenerateContentParameters, type GenerateContentResponse } from '@google/genai';
import type { ApiDiagnosticsSnapshot } from '../types/compatibility.ts';

let cachedClient: GoogleGenAI | null = null;
let cachedApiKey: string | undefined;

export class AppApiError extends Error {
  code: string;
  statusCode: number;

  constructor(code: string, message: string, statusCode = 500) {
    super(message);
    this.code = code;
    this.statusCode = statusCode;
  }
}

interface ModelResolutionCache {
  activeModel: string;
  alternativeModel: string | null;
  availableModels: string[];
  expiresAt: number;
}

let modelCache: ModelResolutionCache | null = null;
let inFlightModelList: Promise<ModelResolutionCache> | null = null;

type GeminiDiagState = ApiDiagnosticsSnapshot['gemini'];

let geminiDiagnostic: GeminiDiagState = {
  configured: Boolean(process.env.GEMINI_API_KEY?.trim()),
  status: process.env.GEMINI_API_KEY?.trim() ? 'idle' : 'unconfigured',
  httpStatus: null,
  lastCheckedAt: null,
  sanitizedMessage: process.env.GEMINI_API_KEY?.trim()
    ? null
    : 'GEMINI_API_KEY is not configured in Settings > Secrets.',
  activeModel: null,
  alternativeModel: null,
  availableModels: [],
  groundingDisabled: true,
};

function sanitizeMessage(raw: string): string {
  return raw
    .replace(/AIza[0-9A-Za-z_-]{20,}/g, '[redacted-key]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 240);
}

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    geminiDiagnostic = {
      ...geminiDiagnostic,
      configured: false,
      status: 'unconfigured',
      httpStatus: null,
      sanitizedMessage: 'GEMINI_API_KEY is not configured in Settings > Secrets.',
    };
    throw new AppApiError(
      'API_KEY_MISSING',
      'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets.',
      500
    );
  }

  if (!cachedClient || cachedApiKey !== apiKey) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    cachedApiKey = apiKey;
    modelCache = null;
  }

  return cachedClient;
}

function normalizeModelId(fullName: string): string {
  return fullName.replace(/^models\//i, '').trim();
}

function pickExactModel(ids: string[], patterns: RegExp[]): string | null {
  for (const rx of patterns) {
    const exact = ids.find((id) => rx.test(id));
    if (exact) return exact;
  }
  return null;
}

export async function resolveSupportedGeminiModels(forceRefresh = false): Promise<ModelResolutionCache> {
  if (!forceRefresh && modelCache && Date.now() <= modelCache.expiresAt) {
    return modelCache;
  }
  if (!forceRefresh && inFlightModelList) {
    return inFlightModelList;
  }

  const promise = (async (): Promise<ModelResolutionCache> => {
    const ai = getGeminiClient();
    const collected: string[] = [];

    try {
      const pager = await ai.models.list({ config: { pageSize: 100 } });
      for await (const m of pager) {
        const actions = m.supportedActions ?? [];
        const supportsGenerate =
          actions.length === 0 || actions.includes('generateContent');
        if (m.name && supportsGenerate) {
          const clean = normalizeModelId(m.name);
          if (clean.toLowerCase().includes('gemini')) {
            collected.push(clean);
          }
        }
      }
    } catch (err) {
      const classified = classifyGeminiError(err);
      geminiDiagnostic = {
        ...geminiDiagnostic,
        configured: true,
        status: 'error',
        httpStatus: classified.statusCode,
        lastCheckedAt: new Date().toISOString(),
        sanitizedMessage: sanitizeMessage(classified.message),
      };
      throw classified;
    }

    const uniqueIds = Array.from(new Set(collected));

    // Filter to relevant Flash / Flash Lite models for diagnostics display
    const flashRelated = uniqueIds.filter((id) =>
      /flash/i.test(id) && !/(image|tts|audio|live|robotics|computer)/i.test(id)
    );

    // 1. Primary: Gemini 3.5 Flash Lite (exact match from Models API)
    const gemini35FlashLite = pickExactModel(uniqueIds, [
      /^gemini-3\.5-flash-lite$/i,
      /^gemini-3\.5-flash-lite-preview$/i,
      /^gemini-3\.5-flash-lite-/i,
    ]);

    // 2. Alternative: Gemini 3.1 Flash Lite (exact match from Models API)
    const gemini31FlashLite = pickExactModel(uniqueIds, [
      /^gemini-3\.1-flash-lite$/i,
      /^gemini-3\.1-flash-lite-preview$/i,
      /^gemini-3\.1-flash-lite-/i,
    ]);

    // 3. Fallback if neither 3.5 nor 3.1 Flash Lite exists: Gemini 2.5 Flash / Lite
    const gemini25Flash = pickExactModel(uniqueIds, [
      /^gemini-2\.5-flash-lite$/i,
      /^gemini-2\.5-flash$/i,
      /^gemini-2\.5-flash-/i,
    ]);

    const orderedCandidates = [
      gemini35FlashLite,
      gemini31FlashLite,
      gemini25Flash,
      flashRelated[0] ?? null,
    ].filter((v): v is string => Boolean(v));

    const uniqueOrdered = Array.from(new Set(orderedCandidates));

    if (uniqueOrdered.length === 0) {
      throw new AppApiError(
        'NO_SUPPORTED_MODEL',
        'No supported Gemini Flash Lite or Flash text model was returned by the Gemini Models API for this key.',
        500
      );
    }

    const resolved: ModelResolutionCache = {
      activeModel: uniqueOrdered[0],
      alternativeModel: uniqueOrdered[1] ?? null,
      availableModels: flashRelated.length > 0 ? flashRelated : uniqueOrdered,
      expiresAt: Date.now() + 10 * 60 * 1000,
    };

    modelCache = resolved;
    geminiDiagnostic = {
      ...geminiDiagnostic,
      configured: true,
      activeModel: resolved.activeModel,
      alternativeModel: resolved.alternativeModel,
      availableModels: resolved.availableModels,
      groundingDisabled: true,
    };

    return resolved;
  })();

  inFlightModelList = promise;
  try {
    return await promise;
  } finally {
    inFlightModelList = null;
  }
}

function extractHttpStatus(err: unknown): number | null {
  if (err && typeof err === 'object' && 'status' in err && typeof (err as { status?: unknown }).status === 'number') {
    return (err as { status: number }).status;
  }
  const msg = err instanceof Error ? err.message : String(err);
  const match = msg.match(/\b(400|401|403|404|429|500|502|503|504)\b/);
  return match ? Number(match[1]) : null;
}

export function classifyGeminiError(err: unknown): AppApiError {
  if (err instanceof AppApiError) return err;

  console.error('[HelixMatch Gemini Error]', err);
  const rawMsg = err instanceof Error ? err.message : String(err);
  const lower = rawMsg.toLowerCase();
  const status = extractHttpStatus(err);

  if (
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('api key should be set') ||
    (status === 400 && lower.includes('key'))
  ) {
    return new AppApiError(
      'API_KEY_INVALID',
      'The Gemini API key appears invalid or missing. Please verify it in Settings > Secrets.',
      400
    );
  }

  if (lower.includes('permission_denied') || status === 403) {
    return new AppApiError(
      'PERMISSION_DENIED',
      'Gemini API access was denied. Check the API key permissions in Settings > Secrets.',
      403
    );
  }

  if (lower.includes('resource_exhausted') || status === 429 || lower.includes('quota')) {
    return new AppApiError(
      'QUOTA_EXCEEDED',
      'Gemini API rate or quota limit reached (HTTP 429). Please wait briefly and retry.',
      429
    );
  }

  if (status === 404 || lower.includes('not_found')) {
    return new AppApiError(
      'MODEL_NOT_FOUND',
      'The requested Gemini model identifier is unavailable for this API key.',
      404
    );
  }

  if (lower.includes('aborted') || lower.includes('timeout') || lower.includes('timed out')) {
    return new AppApiError(
      'TIMEOUT',
      'The Gemini analysis request timed out. Please try again.',
      504
    );
  }

  if (lower.includes('fetch failed') || lower.includes('enotfound') || lower.includes('econnrefused') || lower.includes('network')) {
    return new AppApiError(
      'NETWORK_ERROR',
      'Network failure while reaching Gemini API. Please retry.',
      502
    );
  }

  return new AppApiError(
    'RESEARCH_FAILED',
    sanitizeMessage(rawMsg) || 'Gemini request failed unexpectedly.',
    status ?? 500
  );
}

export async function withRetryAndTimeout<T>(
  fn: (signal: AbortSignal) => Promise<T>,
  timeoutMs = 35000,
  retries = 1
): Promise<T> {
  let lastErr: unknown;

  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(new Error('Request timeout')), timeoutMs);

    try {
      const result = await Promise.race([
        fn(controller.signal),
        new Promise<never>((_, reject) => {
          controller.signal.addEventListener('abort', () => {
            reject(new AppApiError('TIMEOUT', 'Gemini request timed out.', 504));
          });
        }),
      ]);
      clearTimeout(timer);
      return result;
    } catch (err) {
      clearTimeout(timer);
      lastErr = err;
      const classified = classifyGeminiError(err);
      if (
        classified.code === 'API_KEY_MISSING' ||
        classified.code === 'API_KEY_INVALID' ||
        classified.code === 'PERMISSION_DENIED' ||
        classified.code === 'QUOTA_EXCEEDED' ||
        classified.code === 'MODEL_NOT_FOUND'
      ) {
        throw classified;
      }
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
      }
    }
  }

  throw classifyGeminiError(lastErr);
}

export async function generateGeminiWithModelFallback(
  buildRequest: (model: string) => Omit<GenerateContentParameters, 'model'>,
  timeoutMs = 35000
): Promise<{ response: GenerateContentResponse; modelUsed: string }> {
  const ai = getGeminiClient();
  const models = await resolveSupportedGeminiModels();

  const tryModels = [models.activeModel];
  if (models.alternativeModel && models.alternativeModel !== models.activeModel) {
    tryModels.push(models.alternativeModel);
  }

  let lastClassified: AppApiError | null = null;

  for (let i = 0; i < tryModels.length; i++) {
    const model = tryModels[i];
    try {
      const req = buildRequest(model);
      // Enforce zero grounding tools in config
      const cleanConfig = req.config ? { ...req.config } : undefined;
      if (cleanConfig && 'tools' in cleanConfig) {
        delete cleanConfig.tools;
      }

      const response = await withRetryAndTimeout(
        () =>
          ai.models.generateContent({
            ...req,
            model,
            config: cleanConfig,
          }),
        timeoutMs,
        1
      );

      geminiDiagnostic = {
        configured: true,
        status: i === 0 ? 'connected' : 'degraded',
        httpStatus: 200,
        lastCheckedAt: new Date().toISOString(),
        sanitizedMessage:
          i === 0
            ? null
            : `Primary model unavailable; succeeded with alternative model ${model}.`,
        activeModel: model,
        alternativeModel: models.alternativeModel,
        availableModels: models.availableModels,
        groundingDisabled: true,
      };

      return { response, modelUsed: model };
    } catch (err) {
      const classified = classifyGeminiError(err);
      lastClassified = classified;

      geminiDiagnostic = {
        configured: true,
        status: 'error',
        httpStatus: classified.statusCode,
        lastCheckedAt: new Date().toISOString(),
        sanitizedMessage: sanitizeMessage(classified.message),
        activeModel: model,
        alternativeModel: models.alternativeModel,
        availableModels: models.availableModels,
        groundingDisabled: true,
      };

      // Fall back to alternative supported Flash Lite model on 429 or 404
      if (
        (classified.code === 'QUOTA_EXCEEDED' || classified.code === 'MODEL_NOT_FOUND') &&
        i + 1 < tryModels.length
      ) {
        continue;
      }
      throw classified;
    }
  }

  throw lastClassified ?? new AppApiError('RESEARCH_FAILED', 'Gemini request failed.', 500);
}

export function getGeminiDiagnostic(): GeminiDiagState {
  const configured = Boolean(process.env.GEMINI_API_KEY?.trim());
  if (!configured) {
    return {
      configured: false,
      status: 'unconfigured',
      httpStatus: null,
      lastCheckedAt: geminiDiagnostic.lastCheckedAt,
      sanitizedMessage: 'GEMINI_API_KEY is not configured in Settings > Secrets.',
      activeModel: null,
      alternativeModel: null,
      availableModels: [],
      groundingDisabled: true,
    };
  }
  return { ...geminiDiagnostic, configured: true, groundingDisabled: true };
}

export async function testGeminiConnection(): Promise<GeminiDiagState> {
  if (!process.env.GEMINI_API_KEY?.trim()) {
    return getGeminiDiagnostic();
  }

  try {
    await resolveSupportedGeminiModels(true);
    await generateGeminiWithModelFallback(
      () => ({
        contents: 'Respond with exactly OK.',
      }),
      15000
    );
  } catch {
    // Diagnostic state already captured
  }

  return getGeminiDiagnostic();
}
