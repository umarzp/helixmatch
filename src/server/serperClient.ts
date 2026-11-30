import type { ApiServiceDiagnostic, SourceReference } from '../types/compatibility.ts';
import { AppApiError } from './geminiClient.ts';

export interface SerperWebItem {
  title: string;
  link: string;
  snippet: string;
  position?: number;
}

export interface SerperWebResult {
  query: string;
  organic: SerperWebItem[];
  answerBox?: string;
  knowledgeGraph?: Record<string, unknown>;
  sources: SourceReference[];
}

export interface SerperImageItem {
  title: string;
  imageUrl: string;
  thumbnailUrl?: string;
  link: string;
  source?: string;
  imageWidth?: number;
  imageHeight?: number;
}

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const webCache = new Map<string, CacheEntry<SerperWebResult>>();
const imageCache = new Map<string, CacheEntry<SerperImageItem[]>>();
const inFlightWeb = new Map<string, Promise<SerperWebResult>>();
const inFlightImages = new Map<string, Promise<SerperImageItem[]>>();

const TEN_MIN = 10 * 60 * 1000;
const THIRTY_MIN = 30 * 60 * 1000;

let serperDiagnostic: ApiServiceDiagnostic = {
  configured: Boolean(process.env.SERPER_API_KEY?.trim()),
  status: process.env.SERPER_API_KEY?.trim() ? 'idle' : 'unconfigured',
  httpStatus: null,
  lastCheckedAt: null,
  sanitizedMessage: process.env.SERPER_API_KEY?.trim()
    ? null
    : 'SERPER_API_KEY is not set in server environment.',
};

function sanitizeSerperMessage(raw: string): string {
  return raw
    .replace(/[A-Za-z0-9_-]{24,}/g, '[redacted]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 220);
}

export function getSerperDiagnostic(): ApiServiceDiagnostic {
  const configured = Boolean(process.env.SERPER_API_KEY?.trim());
  if (!configured) {
    return {
      configured: false,
      status: 'unconfigured',
      httpStatus: null,
      lastCheckedAt: serperDiagnostic.lastCheckedAt,
      sanitizedMessage: 'SERPER_API_KEY is not configured in Settings > Secrets.',
    };
  }
  return { ...serperDiagnostic, configured: true };
}

function getSerperKey(): string {
  const key = process.env.SERPER_API_KEY?.trim();
  if (!key) {
    serperDiagnostic = {
      configured: false,
      status: 'unconfigured',
      httpStatus: null,
      lastCheckedAt: new Date().toISOString(),
      sanitizedMessage: 'SERPER_API_KEY is not configured in Settings > Secrets.',
    };
    throw new AppApiError(
      'SERPER_KEY_MISSING',
      'SERPER_API_KEY is not configured on the server. Add it in Settings > Secrets to run live internet searches.',
      500
    );
  }
  return key;
}

function extractDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./i, '');
  } catch {
    return 'web';
  }
}

export async function serperWebSearch(
  query: string,
  options: { num?: number; gl?: string; hl?: string } = {}
): Promise<SerperWebResult> {
  const { num = 10, gl = 'in', hl = 'en' } = options;
  const cacheKey = `${gl}::${num}::${query.toLowerCase().trim()}`;

  const cached = webCache.get(cacheKey);
  if (cached && Date.now() <= cached.expiresAt) {
    return cached.value;
  }

  const existingInFlight = inFlightWeb.get(cacheKey);
  if (existingInFlight) return existingInFlight;

  const promise = (async (): Promise<SerperWebResult> => {
    const apiKey = getSerperKey();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);

    try {
      const res = await fetch('https://google.serper.dev/search', {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'X-API-KEY': apiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ q: query, num, gl, hl }),
      });
      clearTimeout(timer);

      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        const msg =
          res.status === 401 || res.status === 403
            ? 'Serper API key was rejected. Check SERPER_API_KEY in Settings > Secrets.'
            : res.status === 429
              ? 'Serper API rate or credit limit reached.'
              : `Serper search returned HTTP ${res.status}.`;
        serperDiagnostic = {
          configured: true,
          status: 'error',
          httpStatus: res.status,
          lastCheckedAt: new Date().toISOString(),
          sanitizedMessage: sanitizeSerperMessage(errText ? `${msg} ${errText}` : msg),
        };
        throw new AppApiError('SERPER_ERROR', msg, res.status >= 400 && res.status < 600 ? res.status : 502);
      }

      const data = (await res.json()) as {
        organic?: Array<{ title?: string; link?: string; snippet?: string; position?: number }>;
        answerBox?: { snippet?: string; answer?: string; title?: string };
        knowledgeGraph?: Record<string, unknown>;
      };

      const organic: SerperWebItem[] = (data.organic ?? [])
        .filter((o) => o.link && o.title)
        .map((o) => ({
          title: o.title!.trim(),
          link: o.link!.trim(),
          snippet: (o.snippet || '').trim(),
          position: o.position,
        }));

      const seenUrls = new Set<string>();
      const sources: SourceReference[] = [];
      for (const item of organic) {
        if (seenUrls.has(item.link)) continue;
        seenUrls.add(item.link);
        sources.push({
          title: item.title,
          url: item.link,
          domain: extractDomain(item.link),
        });
      }

      const answerText =
        data.answerBox?.answer || data.answerBox?.snippet || data.answerBox?.title || undefined;

      const result: SerperWebResult = {
        query,
        organic,
        answerBox: answerText,
        knowledgeGraph: data.knowledgeGraph,
        sources,
      };

      serperDiagnostic = {
        configured: true,
        status: 'connected',
        httpStatus: res.status,
        lastCheckedAt: new Date().toISOString(),
        sanitizedMessage: null,
      };

      if (webCache.size >= 120) {
        const first = webCache.keys().next().value;
        if (first) webCache.delete(first);
      }
      webCache.set(cacheKey, { value: result, expiresAt: Date.now() + TEN_MIN });
      return result;
    } catch (err) {
      clearTimeout(timer);
      if (err instanceof AppApiError) throw err;
      const isTimeout = (err as Error)?.name === 'AbortError';
      const msg = isTimeout
        ? 'Serper search request timed out.'
        : 'Network failure while contacting Serper search API.';
      serperDiagnostic = {
        configured: true,
        status: 'error',
        httpStatus: isTimeout ? 504 : 502,
        lastCheckedAt: new Date().toISOString(),
        sanitizedMessage: msg,
      };
      throw new AppApiError(isTimeout ? 'TIMEOUT' : 'NETWORK_ERROR', msg, isTimeout ? 504 : 502);
    } finally {
      inFlightWeb.delete(cacheKey);
    }
  })();

  inFlightWeb.set(cacheKey, promise);
  return promise;
}

export async function serperImageSearch(
  query: string,
  options: { num?: number; gl?: string } = {}
): Promise<SerperImageItem[]> {
  const { num = 10, gl = 'in' } = options;
  const cacheKey = `img::${gl}::${num}::${query.toLowerCase().trim()}`;

  const cached = imageCache.get(cacheKey);
  if (cached && Date.now() <= cached.expiresAt) {
    return cached.value;
  }

  const existing = inFlightImages.get(cacheKey);
  if (existing) return existing;

  const promise = (async (): Promise<SerperImageItem[]> => {
    const apiKey = getSerperKey();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);

    try {
      const res = await fetch('https://google.serper.dev/images', {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'X-API-KEY': apiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ q: query, num, gl }),
      });
      clearTimeout(timer);

      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        serperDiagnostic = {
          configured: true,
          status: 'error',
          httpStatus: res.status,
          lastCheckedAt: new Date().toISOString(),
          sanitizedMessage: sanitizeSerperMessage(`Serper image search HTTP ${res.status}: ${errText}`),
        };
        return [];
      }

      const data = (await res.json()) as {
        images?: Array<{
          title?: string;
          imageUrl?: string;
          thumbnailUrl?: string;
          link?: string;
          source?: string;
          imageWidth?: number;
          imageHeight?: number;
        }>;
      };

      const items: SerperImageItem[] = (data.images ?? [])
        .filter((img) => img.imageUrl && img.link)
        .map((img) => ({
          title: (img.title || '').trim(),
          imageUrl: img.imageUrl!.trim(),
          thumbnailUrl: img.thumbnailUrl?.trim(),
          link: img.link!.trim(),
          source: img.source?.trim(),
          imageWidth: img.imageWidth,
          imageHeight: img.imageHeight,
        }));

      serperDiagnostic = {
        configured: true,
        status: 'connected',
        httpStatus: res.status,
        lastCheckedAt: new Date().toISOString(),
        sanitizedMessage: null,
      };

      if (imageCache.size >= 150) {
        const first = imageCache.keys().next().value;
        if (first) imageCache.delete(first);
      }
      imageCache.set(cacheKey, { value: items, expiresAt: Date.now() + THIRTY_MIN });
      return items;
    } catch {
      clearTimeout(timer);
      return [];
    } finally {
      inFlightImages.delete(cacheKey);
    }
  })();

  inFlightImages.set(cacheKey, promise);
  return promise;
}

export async function testSerperConnection(): Promise<ApiServiceDiagnostic> {
  if (!process.env.SERPER_API_KEY?.trim()) {
    return getSerperDiagnostic();
  }
  try {
    await serperWebSearch('OPPO A57 specifications', { num: 3, gl: 'in' });
  } catch {
    // Diagnostic state already recorded in serperDiagnostic
  }
  return getSerperDiagnostic();
}
