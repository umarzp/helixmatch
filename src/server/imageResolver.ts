import type { PhonePhotoSet } from '../types/compatibility.ts';
import { fetchWithSsrfGuard, registerVerifiedImage } from './security.ts';
import { serperImageSearch } from './serperClient.ts';

const photoCache = new Map<string, PhonePhotoSet>();
const inFlightPhotos = new Map<string, Promise<PhonePhotoSet>>();

function normalizeKey(brand: string, modelName: string, network: string): string {
  return `${brand}::${modelName}::${network}`.toLowerCase().replace(/\s+/g, ' ').trim();
}

function tokenizeModel(brand: string, modelName: string): string[] {
  const combined = `${brand} ${modelName}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  const stopWords = new Set([
    'smartphone',
    'mobile',
    'phone',
    '4g',
    '5g',
    'lte',
    'dual',
    'sim',
    'global',
    'india',
  ]);
  return Array.from(
    new Set(
      combined
        .split(/\s+/)
        .filter((t) => t.length >= 2 && !stopWords.has(t))
    )
  );
}

function isLikelyBadImageUrl(url: string): boolean {
  const lower = url.toLowerCase();
  if (!lower.startsWith('http://') && !lower.startsWith('https://')) return true;
  if (lower.endsWith('.svg') || lower.includes('.svg?') || lower.includes('data:image')) return true;
  const badFragments = [
    'logo',
    'favicon',
    'sprite',
    'avatar',
    'icon',
    'badge',
    'banner',
    'ads/',
    '/ad-',
    'placeholder',
    'blank.',
    '1x1',
    'pixel',
    'author',
    'profile',
    'gsmarena.com/i/',
    'facebook.com',
    'twitter.com',
    'youtube.com',
    'ytimg.com',
    'lookaside.fbsbx.com',
  ];
  return badFragments.some((frag) => lower.includes(frag));
}

function scoreImageCandidate(
  imageUrl: string,
  altText: string,
  pageTitle: string,
  brand: string,
  modelName: string,
  network?: string
): { score: number; angle: 'front' | 'rear' | 'dual' } {
  const haystack = `${imageUrl} ${altText} ${pageTitle}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ');
  const urlLower = imageUrl.toLowerCase();
  const allTokens = tokenizeModel(brand, modelName);
  const modelTokens = tokenizeModel('', modelName);

  // Strict check: ALL alphanumeric tokens containing digits (e.g. a55, a57, 13, 15, s24) MUST match
  const digitTokens = modelTokens.filter((t) => /\d/.test(t));
  for (const dt of digitTokens) {
    const paddedHaystack = ` ${haystack} `;
    if (!paddedHaystack.includes(` ${dt} `) && !urlLower.includes(dt)) {
      return { score: -100, angle: 'dual' };
    }
  }

  // Reject mismatched 4G vs 5G variants when network is explicitly known
  const normNet = (network || '').toLowerCase();
  const padded = ` ${haystack} `;
  if (normNet === '4g' && padded.includes(' 5g ') && !padded.includes(' 4g ')) {
    return { score: -100, angle: 'dual' };
  }
  if (normNet === '5g' && padded.includes(' 4g ') && !padded.includes(' 5g ')) {
    return { score: -100, angle: 'dual' };
  }

  // Reject spare parts, cases, and accessories so only actual phone photos are picked
  const rejectKeywords = [
    'replacement',
    'spare part',
    'flex cable',
    'camera glass',
    'camera lens',
    'back cover',
    'phone case',
    'flip cover',
    'silicon cover',
    'silicone case',
    'tpu case',
    'tempered glass',
    'screen protector',
    'screen guard',
    'battery',
    'sim tray',
    'lcd',
    'digitizer',
    'touchscreen',
  ];
  if (rejectKeywords.some((kw) => haystack.includes(kw))) {
    return { score: -100, angle: 'dual' };
  }

  const brandLower = brand.toLowerCase().replace(/[^a-z0-9]/g, '');
  const hasBrandMatch = brandLower ? haystack.includes(brandLower) : true;
  const matchedModelTokens = modelTokens.filter(
    (t) => haystack.includes(t) || urlLower.includes(t)
  ).length;

  if (modelTokens.length > 0 && matchedModelTokens < Math.ceil(modelTokens.length * 0.6)) {
    return { score: -100, angle: 'dual' };
  }
  if (!hasBrandMatch && matchedModelTokens < modelTokens.length) {
    return { score: -100, angle: 'dual' };
  }

  const matchedAll = allTokens.filter((t) => haystack.includes(t)).length;
  let score = matchedAll * 12 + matchedModelTokens * 15;

  if (urlLower.includes('fdn2.gsmarena.com/vv/bigpic/') || urlLower.includes('fdn2.gsmarena.com/vv/pics/')) {
    score += 45;
  } else if (urlLower.includes('wikimedia.org')) {
    score += 30;
  } else if (
    urlLower.includes('smartprix.com') ||
    urlLower.includes('91-img.com') ||
    urlLower.includes('gadgets360cdn.com') ||
    urlLower.includes('devicespecifications.com')
  ) {
    score += 25;
  }

  if (brandLower && urlLower.includes(brandLower)) {
    score += 20;
  }

  if (haystack.includes('unboxing') || haystack.includes('box') || haystack.includes('lineageos')) {
    score -= 25;
  }

  let angle: 'front' | 'rear' | 'dual' = 'dual';
  const angleText = `${urlLower} ${altText.toLowerCase()} ${pageTitle.toLowerCase()}`;
  if (/(rear|back view|back design|back panel)/.test(angleText) && !/(front and back|front & back|front-and-back|dual)/.test(angleText)) {
    angle = 'rear';
  } else if (/(front|display|screen|selfie)/.test(angleText) && !/(front and back|front & back|front-and-back|dual)/.test(angleText)) {
    angle = 'front';
  }

  return { score, angle };
}

async function verifyImageUrl(
  imageUrl: string,
  referer?: string
): Promise<{ verified: boolean; finalUrl: string }> {
  if (isLikelyBadImageUrl(imageUrl)) {
    return { verified: false, finalUrl: imageUrl };
  }

  const res = await fetchWithSsrfGuard(imageUrl, {
    method: 'GET',
    timeoutMs: 4500,
    maxBytes: 5 * 1024 * 1024,
    headers: {
      Accept: 'image/avif,image/webp,image/apng,image/jpeg,image/png,*/*;q=0.8',
      ...(referer ? { Referer: referer } : {}),
    },
  });

  if (!res || !res.response.ok) {
    return { verified: false, finalUrl: imageUrl };
  }

  const contentType = res.response.headers.get('content-type')?.toLowerCase() || '';
  if (!contentType.startsWith('image/') || contentType.includes('svg')) {
    return { verified: false, finalUrl: imageUrl };
  }

  try {
    const buf = await res.response.arrayBuffer();
    if (buf.byteLength < 3500) {
      return { verified: false, finalUrl: imageUrl };
    }
    return { verified: true, finalUrl: res.finalUrl };
  } catch {
    return { verified: false, finalUrl: imageUrl };
  }
}

interface ExtractedCandidate {
  imageUrl: string;
  alt: string;
  pageTitle: string;
  pageUrl: string;
  score: number;
  angle: 'front' | 'rear' | 'dual';
}

async function trySerperImages(
  brand: string,
  modelName: string,
  releaseYear: string,
  network: string
): Promise<ExtractedCandidate[]> {
  const yearPart = releaseYear && releaseYear !== 'Unknown' ? releaseYear : '';
  const netPart = network && network !== 'Unknown' ? network : '';
  const base = `${brand} ${modelName} ${netPart} ${yearPart}`.replace(/\s+/g, ' ').trim();

  const [mainImages, angleImages] = await Promise.all([
    serperImageSearch(`${base} smartphone official front back photo`, { num: 10, gl: 'in' }),
    serperImageSearch(`${base} smartphone rear back view`, { num: 6, gl: 'in' }),
  ]);

  const results: ExtractedCandidate[] = [];
  for (const item of [...mainImages, ...angleImages]) {
    if (!item.imageUrl || !item.link) continue;
    const scored = scoreImageCandidate(
      item.imageUrl,
      item.title || '',
      item.source || item.title || '',
      brand,
      modelName,
      network
    );
    if (scored.score > 10) {
      results.push({
        imageUrl: item.imageUrl,
        alt: item.title || `${brand} ${modelName}`,
        pageTitle: item.title || item.source || `${brand} ${modelName}`,
        pageUrl: item.link,
        score: scored.score + 25,
        angle: scored.angle,
      });
    }
  }
  return results;
}

async function tryOptionalGoogleCseImages(
  brand: string,
  modelName: string,
  releaseYear: string
): Promise<ExtractedCandidate[]> {
  const cseKey = process.env.GOOGLE_CSE_API_KEY?.trim();
  const cseCx = process.env.GOOGLE_CSE_CX?.trim();
  if (!cseKey || !cseCx) return [];

  try {
    const query = `${brand} ${modelName} ${releaseYear !== 'Unknown' ? releaseYear : ''} smartphone official photo`;
    const url = new URL('https://www.googleapis.com/customsearch/v1');
    url.searchParams.set('key', cseKey);
    url.searchParams.set('cx', cseCx);
    url.searchParams.set('q', query);
    url.searchParams.set('searchType', 'image');
    url.searchParams.set('num', '8');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(url.toString(), { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return [];

    const json = (await res.json()) as {
      items?: Array<{
        link?: string;
        title?: string;
        image?: { contextLink?: string };
      }>;
    };

    const results: ExtractedCandidate[] = [];
    for (const item of json.items ?? []) {
      if (!item.link) continue;
      const pageUrl = item.image?.contextLink || item.link;
      const scored = scoreImageCandidate(
        item.link,
        item.title || '',
        item.title || '',
        brand,
        modelName
      );
      if (scored.score > 10) {
        results.push({
          imageUrl: item.link,
          alt: item.title || `${brand} ${modelName}`,
          pageTitle: item.title || `${brand} ${modelName}`,
          pageUrl,
          score: scored.score + 15,
          angle: scored.angle,
        });
      }
    }
    return results;
  } catch {
    return [];
  }
}

async function queryWikimediaCommons(
  brand: string,
  modelName: string
): Promise<ExtractedCandidate[]> {
  try {
    const url = new URL('https://commons.wikimedia.org/w/api.php');
    url.searchParams.set('action', 'query');
    url.searchParams.set('generator', 'search');
    url.searchParams.set('gsrsearch', `${brand} ${modelName}`);
    url.searchParams.set('gsrnamespace', '6');
    url.searchParams.set('gsrlimit', '6');
    url.searchParams.set('prop', 'imageinfo');
    url.searchParams.set('iiprop', 'url|mime|size');
    url.searchParams.set('iiurlwidth', '900');
    url.searchParams.set('format', 'json');

    const res = await fetchWithSsrfGuard(url.toString(), { timeoutMs: 4000 });
    if (!res || !res.response.ok) return [];

    const data = (await res.response.json()) as {
      query?: {
        pages?: Record<
          string,
          {
            title?: string;
            imageinfo?: Array<{
              url?: string;
              thumburl?: string;
              descriptionurl?: string;
              mime?: string;
            }>;
          }
        >;
      };
    };

    const candidates: ExtractedCandidate[] = [];
    for (const page of Object.values(data.query?.pages ?? {})) {
      const info = page.imageinfo?.[0];
      if (!info) continue;
      if (info.mime && !info.mime.startsWith('image/')) continue;
      const imgUrl = info.thumburl || info.url;
      if (!imgUrl || !info.descriptionurl) continue;

      const cleanTitle = (page.title || '').replace(/^File:/i, '');
      const scored = scoreImageCandidate(imgUrl, cleanTitle, cleanTitle, brand, modelName);
      if (scored.score > 10) {
        candidates.push({
          imageUrl: imgUrl,
          alt: cleanTitle,
          pageTitle: `Wikimedia Commons: ${cleanTitle}`,
          pageUrl: info.descriptionurl,
          score: scored.score + 10,
          angle: scored.angle,
        });
      }
    }
    return candidates;
  } catch {
    return [];
  }
}

async function queryWikipediaImage(brand: string, modelName: string): Promise<ExtractedCandidate[]> {
  try {
    const searchUrl = new URL('https://en.wikipedia.org/w/api.php');
    searchUrl.searchParams.set('action', 'query');
    searchUrl.searchParams.set('generator', 'search');
    searchUrl.searchParams.set('gsrsearch', `${brand} ${modelName}`);
    searchUrl.searchParams.set('gsrlimit', '4');
    searchUrl.searchParams.set('prop', 'pageimages|info');
    searchUrl.searchParams.set('inprop', 'url');
    searchUrl.searchParams.set('piprop', 'original|thumbnail');
    searchUrl.searchParams.set('pithumbsize', '800');
    searchUrl.searchParams.set('format', 'json');

    const res = await fetchWithSsrfGuard(searchUrl.toString(), { timeoutMs: 4000 });
    if (!res || !res.response.ok) return [];
    const data = (await res.response.json()) as {
      query?: {
        pages?: Record<
          string,
          {
            title?: string;
            fullurl?: string;
            original?: { source?: string };
            thumbnail?: { source?: string };
          }
        >;
      };
    };

    const pages = Object.values(data.query?.pages ?? {});
    const candidates: ExtractedCandidate[] = [];
    for (const p of pages) {
      const img = p.thumbnail?.source || p.original?.source;
      if (!img || !p.fullurl) continue;
      const scored = scoreImageCandidate(img, p.title || '', p.title || '', brand, modelName);
      if (scored.score > 15) {
        candidates.push({
          imageUrl: img,
          alt: p.title || `${brand} ${modelName}`,
          pageTitle: p.title || 'Wikipedia',
          pageUrl: p.fullurl,
          score: scored.score + 5,
          angle: scored.angle,
        });
      }
    }
    return candidates;
  } catch {
    return [];
  }
}

export async function resolveSmartphonePhotos(params: {
  brand: string;
  modelName: string;
  releaseYear: string;
  network: string;
}): Promise<PhonePhotoSet> {
  const key = normalizeKey(params.brand, params.modelName, params.network);
  const cached = photoCache.get(key);
  if (cached) return cached;

  const existing = inFlightPhotos.get(key);
  if (existing) return existing;

  const promise = (async (): Promise<PhonePhotoSet> => {
    const candidates: ExtractedCandidate[] = [];

    // 1. Primary: Serper Image Search
    if (process.env.SERPER_API_KEY?.trim()) {
      const serperCandidates = await trySerperImages(
        params.brand,
        params.modelName,
        params.releaseYear,
        params.network
      );
      candidates.push(...serperCandidates);
    }

    // 2. Optional Google CSE (only if configured and needed)
    if (candidates.length < 2) {
      const cseCandidates = await tryOptionalGoogleCseImages(
        params.brand,
        params.modelName,
        params.releaseYear
      );
      candidates.push(...cseCandidates);
    }

    // 3. Fallback to Wikimedia Commons & Wikipedia if still sparse
    if (candidates.length < 2) {
      const [commonsList, wikiList] = await Promise.all([
        queryWikimediaCommons(params.brand, params.modelName),
        queryWikipediaImage(params.brand, params.modelName),
      ]);
      candidates.push(...commonsList, ...wikiList);
    }

    const deduped = new Map<string, ExtractedCandidate>();
    for (const c of candidates) {
      const existingItem = deduped.get(c.imageUrl);
      if (!existingItem || c.score > existingItem.score) {
        deduped.set(c.imageUrl, c);
      }
    }
    const sorted = Array.from(deduped.values()).sort((a, b) => b.score - a.score);

    let frontBest: { candidate: ExtractedCandidate; proxyUrl: string } | null = null;
    let rearBest: { candidate: ExtractedCandidate; proxyUrl: string } | null = null;
    let dualBest: { candidate: ExtractedCandidate; proxyUrl: string } | null = null;

    for (const candidate of sorted.slice(0, 10)) {
      const check = await verifyImageUrl(candidate.imageUrl, candidate.pageUrl);
      if (!check.verified) continue;

      const token = registerVerifiedImage(check.finalUrl, candidate.pageUrl);
      const proxyUrl = `/api/image-proxy?token=${token}`;

      if (candidate.angle === 'front' && !frontBest) {
        frontBest = { candidate, proxyUrl };
      } else if (candidate.angle === 'rear' && !rearBest) {
        rearBest = { candidate, proxyUrl };
      } else if (!dualBest) {
        dualBest = { candidate, proxyUrl };
      }

      if (frontBest && rearBest) break;
    }

    let result: PhonePhotoSet;

    if (frontBest || rearBest || dualBest) {
      const primary = rearBest || frontBest || dualBest!;
      const frontUrl = frontBest?.proxyUrl ?? dualBest?.proxyUrl ?? rearBest?.proxyUrl ?? null;
      const rearUrl = rearBest?.proxyUrl ?? dualBest?.proxyUrl ?? frontBest?.proxyUrl ?? null;

      result = {
        frontImageUrl: frontUrl,
        rearImageUrl: rearUrl,
        imageSourceUrl: primary.candidate.pageUrl,
        imageSourceTitle:
          primary.candidate.pageTitle || new URL(primary.candidate.pageUrl).hostname,
        frontCaption: frontBest
          ? `${params.brand} ${params.modelName} — Front View`
          : frontUrl
            ? `${params.brand} ${params.modelName} — Reference View`
            : null,
        rearCaption: rearBest
          ? `${params.brand} ${params.modelName} — Rear View`
          : rearUrl
            ? `${params.brand} ${params.modelName} — Reference View`
            : null,
        unavailableReason: null,
      };
    } else {
      result = {
        frontImageUrl: null,
        rearImageUrl: null,
        imageSourceUrl: null,
        imageSourceTitle: null,
        frontCaption: null,
        rearCaption: null,
        unavailableReason: 'Reference image unavailable',
      };
    }

    photoCache.set(key, result);
    return result;
  })();

  inFlightPhotos.set(key, promise);
  try {
    return await promise;
  } finally {
    inFlightPhotos.delete(key);
  }
}
