import { Type } from '@google/genai';
import type {
  AccessoryCategory,
  CompatibilitySearchResult,
  CompatibilityStatus,
  CompatibleModelResult,
  PhoneVariant,
  PhysicalSpecs,
  ResearchProgressEvent,
  SourceReference,
} from '../types/compatibility.ts';
import {
  AppApiError,
  generateGeminiWithModelFallback,
} from './geminiClient.ts';
import { resolveSmartphonePhotos } from './imageResolver.ts';
import { serperWebSearch, type SerperWebResult } from './serperClient.ts';

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const suggestCache = new Map<string, CacheEntry<PhoneVariant[]>>();
const variantCache = new Map<
  string,
  CacheEntry<{ valid: boolean; message?: string; variants: PhoneVariant[] }>
>();
const resultCache = new Map<string, CacheEntry<CompatibilitySearchResult>>();

const inFlightSuggest = new Map<string, Promise<PhoneVariant[]>>();
const inFlightVariants = new Map<
  string,
  Promise<{ valid: boolean; message?: string; variants: PhoneVariant[] }>
>();
const inFlightResearch = new Map<string, Promise<CompatibilitySearchResult>>();

const TEN_MIN = 10 * 60 * 1000;
const FIFTEEN_MIN = 15 * 60 * 1000;

function getCached<T>(map: Map<string, CacheEntry<T>>, key: string): T | null {
  const entry = map.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    map.delete(key);
    return null;
  }
  return entry.value;
}

function setCached<T>(
  map: Map<string, CacheEntry<T>>,
  key: string,
  value: T,
  ttlMs: number,
  maxSize = 60
) {
  if (map.size >= maxSize) {
    const firstKey = map.keys().next().value;
    if (firstKey) map.delete(firstKey);
  }
  map.set(key, { value, expiresAt: Date.now() + ttlMs });
}

function cleanJsonString(raw: string | undefined): string {
  if (!raw) return '{}';
  let text = raw.trim();
  if (text.startsWith('```')) {
    text = text.replace(/^```(?:json)?\s*/i, '').replace(/```$/, '').trim();
  }
  return text;
}

function buildVariantId(v: Partial<PhoneVariant>, idx: number): string {
  const slug = `${v.brand || 'phone'}-${v.modelName || idx}-${v.network || ''}-${v.releaseYear || ''}-${v.modelNumber || ''}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return slug || `variant-${idx}`;
}

function formatSerperEvidence(results: SerperWebResult[], sourceIndexMap: Map<string, number>, allSources: SourceReference[]): string {
  const blocks: string[] = [];

  for (const res of results) {
    const lines: string[] = [`Query: ${res.query}`];
    if (res.answerBox) {
      lines.push(`AnswerBox: ${res.answerBox}`);
    }
    if (res.knowledgeGraph) {
      lines.push(`KnowledgeGraph: ${JSON.stringify(res.knowledgeGraph).slice(0, 600)}`);
    }
    for (const item of res.organic) {
      let idx = sourceIndexMap.get(item.link);
      if (idx === undefined) {
        let domain = 'web';
        try {
          domain = new URL(item.link).hostname.replace(/^www\./i, '');
        } catch {
          domain = 'web';
        }
        idx = allSources.length;
        sourceIndexMap.set(item.link, idx);
        allSources.push({ title: item.title, url: item.link, domain });
      }
      lines.push(`[${idx}] ${item.title} | ${item.link}\nSnippet: ${item.snippet}`);
    }
    blocks.push(lines.join('\n'));
  }

  return blocks.join('\n\n---\n\n');
}

export async function suggestSmartphoneModels(query: string): Promise<PhoneVariant[]> {
  const normalized = query.toLowerCase().trim();
  if (normalized.length < 2) return [];

  const cached = getCached(suggestCache, normalized);
  if (cached) return cached;

  const existing = inFlightSuggest.get(normalized);
  if (existing) return existing;

  const promise = (async (): Promise<PhoneVariant[]> => {
    const webRes = await serperWebSearch(
      `${query} smartphone variants 4G 5G release year model number India specs`,
      { num: 8, gl: 'in' }
    );

    if (webRes.organic.length === 0 && !webRes.knowledgeGraph) {
      return [];
    }

    const sourceIndexMap = new Map<string, number>();
    const allSources: SourceReference[] = [];
    const evidenceText = formatSerperEvidence([webRes], sourceIndexMap, allSources);

    // Single Gemini Flash Lite request (no grounding tools)
    const { response } = await generateGeminiWithModelFallback(
      () => ({
        contents: `Extract up to 6 real smartphone model suggestions matching "${query}" strictly from the live Serper web search results below.
Prioritize Indian-market variants first, then global variants. If "${query}" does not match any real smartphone in the results, return an empty array.

SEARCH RESULTS:
${evidenceText}`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              suggestions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    brand: { type: Type.STRING },
                    modelName: { type: Type.STRING },
                    fullName: { type: Type.STRING },
                    releaseYear: { type: Type.STRING },
                    network: { type: Type.STRING },
                    region: { type: Type.STRING },
                    modelNumber: { type: Type.STRING },
                    alternativeNames: { type: Type.ARRAY, items: { type: Type.STRING } },
                    marketPriority: { type: Type.STRING },
                  },
                  required: [
                    'brand',
                    'modelName',
                    'fullName',
                    'releaseYear',
                    'network',
                    'region',
                    'modelNumber',
                  ],
                },
              },
            },
            required: ['suggestions'],
          },
        },
      }),
      18000
    );

    let parsed: { suggestions?: Array<Partial<PhoneVariant>> } = {};
    try {
      parsed = JSON.parse(cleanJsonString(response.text));
    } catch {
      parsed = { suggestions: [] };
    }

    const variants: PhoneVariant[] = (parsed.suggestions ?? [])
      .filter((s) => s.brand && s.modelName)
      .slice(0, 6)
      .map((s, idx) => ({
        id: buildVariantId(s, idx),
        brand: s.brand!.trim(),
        modelName: s.modelName!.trim(),
        fullName: (s.fullName || `${s.brand} ${s.modelName}`).trim(),
        releaseYear: s.releaseYear?.trim() || 'Unknown',
        network: s.network?.trim() || 'Unknown',
        region: s.region?.trim() || 'Global',
        modelNumber: s.modelNumber?.trim() || 'Unknown',
        alternativeNames: Array.isArray(s.alternativeNames)
          ? s.alternativeNames.filter(Boolean)
          : [],
        marketPriority:
          s.marketPriority === 'INDIA' || /india/i.test(s.region || '')
            ? 'INDIA'
            : 'WORLDWIDE',
      }));

    setCached(suggestCache, normalized, variants, TEN_MIN);
    return variants;
  })();

  inFlightSuggest.set(normalized, promise);
  try {
    return await promise;
  } finally {
    inFlightSuggest.delete(normalized);
  }
}

export async function identifySmartphoneVariants(query: string): Promise<{
  valid: boolean;
  message?: string;
  variants: PhoneVariant[];
}> {
  const normalized = query.toLowerCase().trim();
  if (normalized.length < 2) {
    return {
      valid: false,
      message: 'Please enter a valid smartphone brand and model name.',
      variants: [],
    };
  }

  const cached = getCached(variantCache, normalized);
  if (cached) return cached;

  const existing = inFlightVariants.get(normalized);
  if (existing) return existing;

  const promise = (async () => {
    const [indiaSearch, globalSearch] = await Promise.all([
      serperWebSearch(
        `"${query}" smartphone variants 4G 5G release year model number India specs`,
        { num: 8, gl: 'in' }
      ),
      serperWebSearch(`"${query}" gsmarena specs model number versions`, {
        num: 6,
        gl: 'us',
      }),
    ]);

    const sourceIndexMap = new Map<string, number>();
    const allSources: SourceReference[] = [];
    const evidenceText = formatSerperEvidence(
      [indiaSearch, globalSearch],
      sourceIndexMap,
      allSources
    );

    // Single Gemini Flash Lite request (no grounding tools)
    const { response } = await generateGeminiWithModelFallback(
      () => ({
        contents: `Identify all distinct official smartphone variants for "${query}" based strictly on the live Serper web search findings below.
Check:
- Brand and exact model name
- Release year (distinguish reused names across different years, e.g. 2016 vs 2022)
- 4G vs 5G network variants
- Regional variants (India vs Global vs China)
- Alternative / rebranded model names
- Manufacturer model numbers (e.g., CPH2387, SM-A556E)
Prioritize Indian-market variants first, then include major worldwide variants.
If "${query}" is NOT a real smartphone model in the search results, set isValidSmartphoneModel to false and explain briefly in validationMessage.

SERPER SEARCH FINDINGS:
${evidenceText}`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              isValidSmartphoneModel: { type: Type.BOOLEAN },
              validationMessage: { type: Type.STRING },
              variants: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    brand: { type: Type.STRING },
                    modelName: { type: Type.STRING },
                    fullName: { type: Type.STRING },
                    releaseYear: { type: Type.STRING },
                    network: { type: Type.STRING },
                    region: { type: Type.STRING },
                    modelNumber: { type: Type.STRING },
                    alternativeNames: { type: Type.ARRAY, items: { type: Type.STRING } },
                    marketPriority: { type: Type.STRING },
                  },
                  required: [
                    'brand',
                    'modelName',
                    'fullName',
                    'releaseYear',
                    'network',
                    'region',
                    'modelNumber',
                  ],
                },
              },
            },
            required: ['isValidSmartphoneModel', 'variants'],
          },
        },
      }),
      20000
    );

    let parsed: {
      isValidSmartphoneModel?: boolean;
      validationMessage?: string;
      variants?: Array<Partial<PhoneVariant>>;
    } = {};

    try {
      parsed = JSON.parse(cleanJsonString(response.text));
    } catch {
      throw new AppApiError('PARSE_ERROR', 'Could not parse smartphone variant details.', 500);
    }

    const variants: PhoneVariant[] = (parsed.variants ?? [])
      .filter((v) => v.brand && v.modelName)
      .map((v, idx) => ({
        id: buildVariantId(v, idx),
        brand: v.brand!.trim(),
        modelName: v.modelName!.trim(),
        fullName: (v.fullName || `${v.brand} ${v.modelName}`).trim(),
        releaseYear: v.releaseYear?.trim() || 'Unknown',
        network: v.network?.trim() || 'Unknown',
        region: v.region?.trim() || 'Global',
        modelNumber: v.modelNumber?.trim() || 'Unknown',
        alternativeNames: Array.isArray(v.alternativeNames)
          ? v.alternativeNames.filter(Boolean)
          : [],
        marketPriority:
          v.marketPriority === 'INDIA' || /india/i.test(v.region || '')
            ? 'INDIA'
            : 'WORLDWIDE',
      }));

    const result = {
      valid: Boolean(parsed.isValidSmartphoneModel) && variants.length > 0,
      message:
        parsed.validationMessage ||
        (variants.length === 0
          ? `No verified smartphone model found for "${query}".`
          : undefined),
      variants,
    };

    setCached(variantCache, normalized, result, TEN_MIN);
    return result;
  })();

  inFlightVariants.set(normalized, promise);
  try {
    return await promise;
  } finally {
    inFlightVariants.delete(normalized);
  }
}

const STATUS_ORDER: Record<CompatibilityStatus, number> = {
  VERIFIED_FIT: 0,
  SUPPLIER_CONFIRMED: 1,
  POSSIBLE_FIT: 2,
  INSUFFICIENT_EVIDENCE: 3,
  NOT_COMPATIBLE: 4,
};

const VALID_STATUSES = new Set<CompatibilityStatus>([
  'VERIFIED_FIT',
  'SUPPLIER_CONFIRMED',
  'POSSIBLE_FIT',
  'NOT_COMPATIBLE',
  'INSUFFICIENT_EVIDENCE',
]);

function normalizeSpecs(raw: Partial<PhysicalSpecs> | undefined): PhysicalSpecs {
  const val = (v: unknown) =>
    typeof v === 'string' && v.trim() && v.trim().toLowerCase() !== 'n/a'
      ? v.trim()
      : 'Unknown';
  return {
    heightMm: val(raw?.heightMm),
    widthMm: val(raw?.widthMm),
    thicknessMm: val(raw?.thicknessMm),
    displaySize: val(raw?.displaySize),
    displayAspectRatio: val(raw?.displayAspectRatio),
    bodyShape: val(raw?.bodyShape),
    cornerRadius: val(raw?.cornerRadius),
    cameraLayout: val(raw?.cameraLayout),
    buttonPositions: val(raw?.buttonPositions),
    portAndCutoutPositions: val(raw?.portAndCutoutPositions),
    frontGlassAndNotch: val(raw?.frontGlassAndNotch),
  };
}

export async function runCompatibilityResearch(
  variant: PhoneVariant,
  accessoryCategory: AccessoryCategory,
  onProgress: (event: ResearchProgressEvent) => void
): Promise<CompatibilitySearchResult> {
  const cacheKey = `${variant.id}::${accessoryCategory}`;
  const cached = getCached(resultCache, cacheKey);
  if (cached) {
    const stages: ResearchProgressEvent['stage'][] = [
      'identifying',
      'searching_listings',
      'finding_models',
      'comparing_specs',
      'checking_evidence',
      'retrieving_photos',
      'preparing_results',
    ];
    for (const stage of stages) {
      onProgress({
        type: 'stage',
        stage,
        status: 'completed',
        detail: 'Served from active session cache',
      });
    }
    return cached;
  }

  // Deduplicate identical concurrent in-flight requests
  const existingPromise = inFlightResearch.get(cacheKey);
  if (existingPromise) {
    onProgress({
      type: 'stage',
      stage: 'identifying',
      status: 'active',
      detail: 'Joining active research request for this model',
    });
    const shared = await existingPromise;
    return shared;
  }

  const runPromise = (async (): Promise<CompatibilitySearchResult> => {
    const baseName = `${variant.brand} ${variant.modelName}`.trim();
    const yearStr = variant.releaseYear !== 'Unknown' ? variant.releaseYear : '';
    const netStr = variant.network !== 'Unknown' ? variant.network : '';
    const phoneLabel = `${baseName}${netStr ? ` ${netStr}` : ''}${yearStr ? ` (${yearStr})` : ''}`;
    const isCase = accessoryCategory === 'BACK_CASE';

    // Stage 1: Identifying smartphone model & dimensions via Serper
    onProgress({
      type: 'stage',
      stage: 'identifying',
      status: 'active',
      detail: `Collecting official dimensions and physical specs for ${phoneLabel} via Serper`,
    });

    const specQuery = `"${baseName}" ${netStr} ${yearStr} dimensions weight display camera specs gsmarena`.replace(/\s+/g, ' ').trim();
    const specSerper = await serperWebSearch(specQuery, { num: 8, gl: 'in' });

    onProgress({
      type: 'stage',
      stage: 'identifying',
      status: 'completed',
      detail: `Retrieved ${specSerper.organic.length} specification sources for ${phoneLabel}`,
    });

    // Stage 2 & 3: Searching accessory listings & cross-brand models via Serper
    onProgress({
      type: 'stage',
      stage: 'searching_listings',
      status: 'active',
      detail: `Searching Amazon, Flipkart, wholesale catalogues & cross-brand listings via Serper`,
    });

    const qListings = isCase
      ? `"${baseName}" ${netStr} case compatible with other models OR "common back cover" OR "interchangeable"`.replace(/\s+/g, ' ').trim()
      : `"${baseName}" ${netStr} tempered glass compatible models OR "common screen protector"`.replace(/\s+/g, ' ').trim();

    const qRetail = isCase
      ? `"${baseName}" back cover compatible models Flipkart Amazon Alibaba wholesale`.replace(/\s+/g, ' ').trim()
      : `"${baseName}" tempered glass screen guard compatible models Flipkart Amazon`.replace(/\s+/g, ' ').trim();

    const qCrossBrand = isCase
      ? `"${baseName}" ${yearStr} same back cover OR rebranded OR dimensions camera layout comparison`.replace(/\s+/g, ' ').trim()
      : `"${baseName}" ${yearStr} common tempered glass list dimensions notch comparison`.replace(/\s+/g, ' ').trim();

    const queriesExecuted = [specQuery, qListings, qRetail, qCrossBrand];

    const [listingsRes, retailRes, crossBrandRes] = await Promise.all([
      serperWebSearch(qListings, { num: 10, gl: 'in' }),
      serperWebSearch(qRetail, { num: 10, gl: 'in' }),
      serperWebSearch(qCrossBrand, { num: 8, gl: 'in' }),
    ]);

    const sourceIndexMap = new Map<string, number>();
    const allSerperSources: SourceReference[] = [];
    const combinedEvidenceText = formatSerperEvidence(
      [specSerper, listingsRes, retailRes, crossBrandRes],
      sourceIndexMap,
      allSerperSources
    );

    onProgress({
      type: 'stage',
      stage: 'searching_listings',
      status: 'completed',
      detail: `Collected ${allSerperSources.length} unique web source URLs via Serper`,
    });

    onProgress({
      type: 'stage',
      stage: 'finding_models',
      status: 'active',
      detail: 'Analyzing cross-brand listings and rebranded chassis equivalents',
    });

    // Stage 3 & 4: ONE single Gemini Flash Lite analysis request (no grounding tools)
    onProgress({
      type: 'stage',
      stage: 'comparing_specs',
      status: 'active',
      detail: 'Running Gemini Flash Lite physical compatibility & cutout analysis',
    });

    const analysisPrompt = `You are a precision mobile accessory compatibility analyst. Analyze ONLY the live Serper web search evidence provided below and output structured JSON.

TARGET PHONE:
- Brand: ${variant.brand}
- Model: ${variant.modelName}
- Release Year: ${variant.releaseYear}
- Network: ${variant.network}
- Region: ${variant.region}
- Model Number: ${variant.modelNumber}
- Accessory Category: ${accessoryCategory}

${
  isCase
    ? `BACK CASE ANALYSIS REQUIREMENTS:
- Analyze height, width, thickness, body shape, corner radius, camera module dimensions & position, flash position, power/volume/fingerprint positions, charging port, speaker/mic openings, and 3.5mm headphone jack.
- Prioritize explicit accessory manufacturer/retail/wholesale listings that list multiple models for the same back cover.
- Never classify as VERIFIED_FIT based solely on matching dimensions.
- Distinguish compatibility separately for flexibleTpu, silicone, and rigidHardCase.`
    : `SCREEN GUARD ANALYSIS REQUIREMENTS:
- Analyze actual protector dimensions, display size, aspect ratio, front glass shape (flat vs curved), edge curvature, punch-hole/waterdrop notch position, earpiece position, screen corner radius, and bezel dimensions.
- Do NOT assume phones with the same display size share the same screen protector.
- Evaluate separately for clearTemperedGlass, fullCoverageTemperedGlass, blackBorderTemperedGlass, privacyGlass, and hydrogelProtector.`
}

CLASSIFICATION RULES (STRICT):
- "VERIFIED_FIT": ONLY when physical testing evidence in the search results confirms the accessory fits both models.
- "SUPPLIER_CONFIRMED": When an accessory seller, manufacturer, or wholesale listing explicitly lists both models together for the same accessory.
- "POSSIBLE_FIT": When physical specifications appear aligned across sources, without direct fitting evidence.
- "NOT_COMPATIBLE": When evidence shows physical fitting differences (e.g., 4G vs 5G frame/camera differences or different year releases). Include confusing lookalike models so retailers avoid stocking errors.
- "INSUFFICIENT_EVIDENCE": When available evidence is inadequate.

CRITICAL RULES:
- NEVER invent compatibility percentages.
- NEVER fabricate specifications; use "Unknown" when not confirmed in the evidence.
- NEVER invent source URLs; cite ONLY integer indices from [0]..[${Math.max(0, allSerperSources.length - 1)}] in "sourceIndices".
- Do NOT restrict results to the searched phone's brand; include cross-brand matches (OPPO, Realme, OnePlus, Vivo, iQOO, Redmi, Xiaomi, POCO, Samsung, Motorola, Nothing, CMF, Tecno, Infinix, Nokia, HMD, Apple, Google Pixel, Honor, Huawei).
- If no reliable matches appear in the evidence, return an empty "compatibleModels" array.

--- COLLECTED SERPER WEB EVIDENCE ---
${combinedEvidenceText}`;

    const { response: synthesisRes } = await generateGeminiWithModelFallback(
      () => ({
        contents: analysisPrompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              searchedPhoneSpecs: {
                type: Type.OBJECT,
                properties: {
                  heightMm: { type: Type.STRING },
                  widthMm: { type: Type.STRING },
                  thicknessMm: { type: Type.STRING },
                  displaySize: { type: Type.STRING },
                  displayAspectRatio: { type: Type.STRING },
                  bodyShape: { type: Type.STRING },
                  cornerRadius: { type: Type.STRING },
                  cameraLayout: { type: Type.STRING },
                  buttonPositions: { type: Type.STRING },
                  portAndCutoutPositions: { type: Type.STRING },
                  frontGlassAndNotch: { type: Type.STRING },
                },
                required: [
                  'heightMm',
                  'widthMm',
                  'thicknessMm',
                  'displaySize',
                  'cameraLayout',
                  'frontGlassAndNotch',
                ],
              },
              searchedPhoneSourceIndices: { type: Type.ARRAY, items: { type: Type.INTEGER } },
              compatibleModels: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    brand: { type: Type.STRING },
                    modelName: { type: Type.STRING },
                    releaseYear: { type: Type.STRING },
                    networkVariant: { type: Type.STRING },
                    regionMarket: { type: Type.STRING },
                    modelNumber: { type: Type.STRING },
                    status: { type: Type.STRING },
                    isRebrandedEquivalent: { type: Type.BOOLEAN },
                    compatibleSubtypes: { type: Type.ARRAY, items: { type: Type.STRING } },
                    backCaseSubtypeSupport: {
                      type: Type.OBJECT,
                      properties: {
                        flexibleTpu: { type: Type.STRING },
                        silicone: { type: Type.STRING },
                        rigidHardCase: { type: Type.STRING },
                        notes: { type: Type.STRING },
                      },
                    },
                    screenGuardSubtypeSupport: {
                      type: Type.OBJECT,
                      properties: {
                        clearTemperedGlass: { type: Type.STRING },
                        fullCoverageTemperedGlass: { type: Type.STRING },
                        blackBorderTemperedGlass: { type: Type.STRING },
                        privacyGlass: { type: Type.STRING },
                        hydrogelProtector: { type: Type.STRING },
                        notes: { type: Type.STRING },
                      },
                    },
                    compatibilityExplanation: { type: Type.STRING },
                    supportingEvidence: { type: Type.STRING },
                    matchingSpecifications: { type: Type.ARRAY, items: { type: Type.STRING } },
                    importantDifferences: { type: Type.ARRAY, items: { type: Type.STRING } },
                    specs: {
                      type: Type.OBJECT,
                      properties: {
                        heightMm: { type: Type.STRING },
                        widthMm: { type: Type.STRING },
                        thicknessMm: { type: Type.STRING },
                        displaySize: { type: Type.STRING },
                        displayAspectRatio: { type: Type.STRING },
                        bodyShape: { type: Type.STRING },
                        cornerRadius: { type: Type.STRING },
                        cameraLayout: { type: Type.STRING },
                        buttonPositions: { type: Type.STRING },
                        portAndCutoutPositions: { type: Type.STRING },
                        frontGlassAndNotch: { type: Type.STRING },
                      },
                    },
                    sourceIndices: { type: Type.ARRAY, items: { type: Type.INTEGER } },
                  },
                  required: [
                    'brand',
                    'modelName',
                    'status',
                    'compatibilityExplanation',
                    'supportingEvidence',
                    'specs',
                  ],
                },
              },
              searchLimitations: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['searchedPhoneSpecs', 'compatibleModels', 'searchLimitations'],
          },
        },
      }),
      35000
    );

    onProgress({
      type: 'stage',
      stage: 'finding_models',
      status: 'completed',
      detail: 'Identified candidate same-brand and cross-brand models',
    });

    onProgress({
      type: 'stage',
      stage: 'comparing_specs',
      status: 'completed',
      detail: 'Completed physical dimension & structural comparison',
    });

    // Stage 5: Checking supporting evidence
    onProgress({
      type: 'stage',
      stage: 'checking_evidence',
      status: 'active',
      detail: 'Validating source citations and evidence tiers',
    });

    interface RawSynthesis {
      searchedPhoneSpecs?: Partial<PhysicalSpecs>;
      searchedPhoneSourceIndices?: number[];
      compatibleModels?: Array<{
        brand?: string;
        modelName?: string;
        releaseYear?: string;
        networkVariant?: string;
        regionMarket?: string;
        modelNumber?: string;
        status?: string;
        isRebrandedEquivalent?: boolean;
        compatibleSubtypes?: string[];
        backCaseSubtypeSupport?: CompatibleModelResult['backCaseSubtypeSupport'];
        screenGuardSubtypeSupport?: CompatibleModelResult['screenGuardSubtypeSupport'];
        compatibilityExplanation?: string;
        supportingEvidence?: string;
        matchingSpecifications?: string[];
        importantDifferences?: string[];
        specs?: Partial<PhysicalSpecs>;
        sourceIndices?: number[];
      }>;
      searchLimitations?: string[];
    }

    let rawJson: RawSynthesis = {};
    try {
      rawJson = JSON.parse(cleanJsonString(synthesisRes.text)) as RawSynthesis;
    } catch {
      throw new AppApiError(
        'PARSE_ERROR',
        'Failed to structure compatibility analysis response.',
        500
      );
    }

    const mapIndicesToSources = (indices: number[] | undefined): SourceReference[] => {
      if (!Array.isArray(indices)) return [];
      const seen = new Set<string>();
      const out: SourceReference[] = [];
      for (const idx of indices) {
        if (typeof idx === 'number' && idx >= 0 && idx < allSerperSources.length) {
          const src = allSerperSources[idx];
          if (!seen.has(src.url)) {
            seen.add(src.url);
            out.push(src);
          }
        }
      }
      return out;
    };

    const searchedPhoneSources = mapIndicesToSources(rawJson.searchedPhoneSourceIndices);
    const searchedSpecs = normalizeSpecs(rawJson.searchedPhoneSpecs);

    const rawModels = (rawJson.compatibleModels ?? []).filter(
      (m) =>
        m.brand &&
        m.modelName &&
        `${m.brand} ${m.modelName}`.toLowerCase().trim() !==
          `${variant.brand} ${variant.modelName}`.toLowerCase().trim()
    );

    const seenModels = new Set<string>();
    const validatedModels: Omit<CompatibleModelResult, 'photos'>[] = [];

    for (let i = 0; i < rawModels.length; i++) {
      const m = rawModels[i];
      const brand = m.brand!.trim();
      const modelName = m.modelName!.trim();
      const networkVariant = m.networkVariant?.trim() || 'Unknown';
      const dedupKey = `${brand}::${modelName}::${networkVariant}`.toLowerCase();
      if (seenModels.has(dedupKey)) continue;
      seenModels.add(dedupKey);

      const rawStatus = (m.status || '')
        .toUpperCase()
        .replace(/\s+/g, '_') as CompatibilityStatus;
      const status: CompatibilityStatus = VALID_STATUSES.has(rawStatus)
        ? rawStatus
        : 'INSUFFICIENT_EVIDENCE';

      let sources = mapIndicesToSources(m.sourceIndices);
      if (sources.length === 0 && allSerperSources.length > 0) {
        const token = modelName.toLowerCase();
        const matching = allSerperSources.filter(
          (s) => s.title.toLowerCase().includes(token) || s.url.toLowerCase().includes(token)
        );
        sources = matching.length > 0 ? matching.slice(0, 3) : allSerperSources.slice(0, 2);
      }

      const regionMarket =
        m.regionMarket?.toUpperCase() === 'INDIA' || /india/i.test(m.regionMarket || '')
          ? 'INDIA'
          : 'WORLDWIDE';

      validatedModels.push({
        id: `${brand}-${modelName}-${networkVariant}-${i}`
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-'),
        brand,
        modelName,
        releaseYear: m.releaseYear?.trim() || 'Unknown',
        networkVariant,
        regionMarket,
        modelNumber: m.modelNumber?.trim() || 'Unknown',
        status,
        isSameBrand: brand.toLowerCase() === variant.brand.toLowerCase(),
        isRebrandedEquivalent: Boolean(m.isRebrandedEquivalent),
        accessoryCategory,
        compatibleSubtypes: Array.isArray(m.compatibleSubtypes)
          ? m.compatibleSubtypes.filter(Boolean)
          : [],
        backCaseSubtypeSupport: isCase ? m.backCaseSubtypeSupport : undefined,
        screenGuardSubtypeSupport: !isCase ? m.screenGuardSubtypeSupport : undefined,
        compatibilityExplanation: m.compatibilityExplanation?.trim() || 'Details unavailable.',
        supportingEvidence:
          m.supportingEvidence?.trim() || 'Based on live Serper web search results.',
        matchingSpecifications: Array.isArray(m.matchingSpecifications)
          ? m.matchingSpecifications.filter(Boolean)
          : [],
        importantDifferences: Array.isArray(m.importantDifferences)
          ? m.importantDifferences.filter(Boolean)
          : [],
        specs: normalizeSpecs(m.specs),
        sourceUrls: sources,
      });

      if (validatedModels.length >= 12) break;
    }

    validatedModels.sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status]);

    onProgress({
      type: 'stage',
      stage: 'checking_evidence',
      status: 'completed',
      detail: `Verified ${validatedModels.length} evaluated model${validatedModels.length === 1 ? '' : 's'} with ${allSerperSources.length} Serper sources`,
    });

    // Stage 6: Retrieving real reference photos via Serper Image Search
    onProgress({
      type: 'stage',
      stage: 'retrieving_photos',
      status: 'active',
      detail: `Fetching front & rear reference photos via Serper Image Search for ${validatedModels.length + 1} models`,
    });

    const [searchedPhotos, ...matchedPhotosList] = await Promise.all([
      resolveSmartphonePhotos({
        brand: variant.brand,
        modelName: variant.modelName,
        releaseYear: variant.releaseYear,
        network: variant.network,
      }),
      ...validatedModels.map((m) =>
        resolveSmartphonePhotos({
          brand: m.brand,
          modelName: m.modelName,
          releaseYear: m.releaseYear,
          network: m.networkVariant,
        })
      ),
    ]);

    const compatibleModels: CompatibleModelResult[] = validatedModels.map((m, idx) => ({
      ...m,
      photos: matchedPhotosList[idx],
    }));

    onProgress({
      type: 'stage',
      stage: 'retrieving_photos',
      status: 'completed',
      detail: 'Reference photography validation complete',
    });

    // Stage 7: Preparing results
    onProgress({
      type: 'stage',
      stage: 'preparing_results',
      status: 'active',
      detail: 'Finalizing compatibility report',
    });

    const finalResult: CompatibilitySearchResult = {
      searchedPhone: {
        variant,
        specs: searchedSpecs,
        photos: searchedPhotos,
        sourceUrls:
          searchedPhoneSources.length > 0
            ? searchedPhoneSources
            : allSerperSources.slice(0, 4),
      },
      accessoryCategory,
      compatibleModels,
      researchTimestamp: new Date().toISOString(),
      searchQueriesExecuted: queriesExecuted,
      searchLimitations:
        Array.isArray(rawJson.searchLimitations) && rawJson.searchLimitations.length > 0
          ? rawJson.searchLimitations
          : [
              'Physical fit depends on case rigidity (flexible TPU vs rigid polycarbonate) and screen protector edge coverage; verify camera island and button alignment physically when stocking.',
            ],
      allGroundingSources: allSerperSources,
    };

    setCached(resultCache, cacheKey, finalResult, FIFTEEN_MIN, 30);

    onProgress({
      type: 'stage',
      stage: 'preparing_results',
      status: 'completed',
      detail: 'Results ready',
    });

    return finalResult;
  })();

  inFlightResearch.set(cacheKey, runPromise);
  try {
    return await runPromise;
  } finally {
    inFlightResearch.delete(cacheKey);
  }
}
