import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import net from 'node:net';
import type { Request, Response, NextFunction } from 'express';

// Session-only in-memory allowlist for verified discovered image URLs
// Maps opaque token -> { url, referer, createdAt }
interface VerifiedImageEntry {
  url: string;
  referer?: string;
  createdAt: number;
}

const verifiedImagesByToken = new Map<string, VerifiedImageEntry>();
const tokenByUrl = new Map<string, string>();
const MAX_VERIFIED_IMAGES = 1500;

export function registerVerifiedImage(url: string, referer?: string): string {
  const existing = tokenByUrl.get(url);
  if (existing && verifiedImagesByToken.has(existing)) {
    return existing;
  }

  if (verifiedImagesByToken.size >= MAX_VERIFIED_IMAGES) {
    // Evict oldest 200 entries
    let count = 0;
    for (const [key, entry] of verifiedImagesByToken.entries()) {
      verifiedImagesByToken.delete(key);
      tokenByUrl.delete(entry.url);
      count++;
      if (count >= 200) break;
    }
  }

  const token = crypto.randomBytes(16).toString('hex');
  verifiedImagesByToken.set(token, { url, referer, createdAt: Date.now() });
  tokenByUrl.set(url, token);
  return token;
}

export function getVerifiedImageEntry(token: string): VerifiedImageEntry | null {
  if (!/^[a-f0-9]{32}$/.test(token)) return null;
  return verifiedImagesByToken.get(token) ?? null;
}

function isPrivateOrReservedIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 0) return true; // 0.0.0.0/8
    if (a === 10) return true; // 10.0.0.0/8
    if (a === 127) return true; // 127.0.0.0/8 loopback
    if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
    if (a === 192 && b === 168) return true; // 192.168.0.0/16
    if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
    if (a >= 224) return true; // multicast / reserved
    return false;
  }

  if (net.isIPv6(ip)) {
    const normalized = ip.toLowerCase();
    if (normalized === '::1' || normalized === '::') return true;
    if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true; // unique local
    if (normalized.startsWith('fe80')) return true; // link-local
    if (normalized.startsWith('::ffff:')) {
      const mappedV4 = normalized.slice('::ffff:'.length);
      if (net.isIPv4(mappedV4)) return isPrivateOrReservedIp(mappedV4);
    }
    return false;
  }

  return true;
}

export async function isSafePublicHttpUrl(rawUrl: string): Promise<URL | null> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return null;
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return null;
  }

  const hostname = parsed.hostname.toLowerCase();
  if (
    !hostname ||
    hostname === 'localhost' ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    hostname === 'metadata.google.internal'
  ) {
    return null;
  }

  if (net.isIP(hostname)) {
    return isPrivateOrReservedIp(hostname) ? null : parsed;
  }

  try {
    const records = await dns.lookup(hostname, { all: true });
    if (!records || records.length === 0) return null;
    for (const rec of records) {
      if (isPrivateOrReservedIp(rec.address)) {
        return null;
      }
    }
    return parsed;
  } catch {
    return null;
  }
}

export interface SafeFetchOptions {
  timeoutMs?: number;
  maxBytes?: number;
  method?: 'GET' | 'HEAD';
  headers?: Record<string, string>;
  maxRedirects?: number;
}

export async function fetchWithSsrfGuard(
  rawUrl: string,
  options: SafeFetchOptions = {}
): Promise<{ response: globalThis.Response; finalUrl: string } | null> {
  const {
    timeoutMs = 5000,
    maxBytes = 2 * 1024 * 1024,
    method = 'GET',
    headers = {},
    maxRedirects = 4,
  } = options;

  let currentUrl = rawUrl;

  for (let hop = 0; hop <= maxRedirects; hop++) {
    const safeUrl = await isSafePublicHttpUrl(currentUrl);
    if (!safeUrl) return null;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const res = await fetch(safeUrl.toString(), {
        method,
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (compatible; HelixMatchBot/1.0; +https://helixmatch.local)',
          Accept: '*/*',
          ...headers,
        },
      });

      clearTimeout(timer);

      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get('location');
        if (!location) return null;
        currentUrl = new URL(location, safeUrl).toString();
        continue;
      }

      const contentLengthHeader = res.headers.get('content-length');
      if (contentLengthHeader) {
        const len = Number(contentLengthHeader);
        if (!Number.isNaN(len) && len > maxBytes) {
          return null;
        }
      }

      return { response: res, finalUrl: safeUrl.toString() };
    } catch {
      clearTimeout(timer);
      return null;
    }
  }

  return null;
}

export function sanitizeTextInput(input: unknown, maxLength = 120): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

// Simple sliding window in-memory rate limiter per IP
export function createRateLimiter(maxRequests: number, windowMs: number) {
  const buckets = new Map<string, number[]>();

  return (req: Request, res: Response, next: NextFunction) => {
    const ip =
      (typeof req.headers['x-forwarded-for'] === 'string'
        ? req.headers['x-forwarded-for'].split(',')[0].trim()
        : req.ip) || 'unknown';
    const now = Date.now();
    const cutoff = now - windowMs;
    const timestamps = (buckets.get(ip) ?? []).filter((t) => t > cutoff);

    if (timestamps.length >= maxRequests) {
      res.status(429).json({
        error: {
          code: 'RATE_LIMITED',
          message: 'Too many requests. Please wait a moment before searching again.',
        },
      });
      return;
    }

    timestamps.push(now);
    buckets.set(ip, timestamps);

    // Occasional cleanup
    if (buckets.size > 500) {
      for (const [key, list] of buckets.entries()) {
        if (list.every((t) => t <= cutoff)) buckets.delete(key);
      }
    }

    next();
  };
}
