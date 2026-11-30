import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Loader2, RefreshCw, SearchX } from 'lucide-react';
import { ApiDiagnosticsPanel } from './components/ApiDiagnosticsPanel';
import { CompatibleModelCard } from './components/CompatibleModelCard';
import { ComparisonModal } from './components/ComparisonModal';
import {
  FilterBar,
  type BrandScopeFilter,
  type MarketFilter,
  type ViewMode,
} from './components/FilterBar';
import { Header } from './components/Header';
import { InfoSections } from './components/InfoSections';
import { PhotoModal } from './components/PhotoModal';
import { INITIAL_STAGES, ResearchProgress, type StageState } from './components/ResearchProgress';
import { SearchHero } from './components/SearchHero';
import { SearchedPhoneCard } from './components/SearchedPhoneCard';
import { SourcesModal } from './components/SourcesModal';
import { VariantSelector } from './components/VariantSelector';
import type {
  AccessoryCategory,
  ApiDiagnosticsSnapshot,
  CompatibilitySearchResult,
  CompatibilityStatus,
  CompatibleModelResult,
  PhonePhotoSet,
  PhoneVariant,
  ResearchProgressEvent,
  SourceReference,
} from './types/compatibility';

const DEFAULT_BACK_CASE_SUBTYPES = ['Flexible TPU', 'Silicone', 'Rigid Hard Case'];
const DEFAULT_SCREEN_GUARD_SUBTYPES = [
  'Clear Tempered Glass',
  'Full-Coverage Tempered Glass',
  'Black-Border Tempered Glass',
  'Privacy Glass',
  'Hydrogel Screen Protector',
];

export default function App() {
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('helixmatch-theme');
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
      return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('helixmatch-theme', isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage failures
    }
  }, [isDark]);

  const [query, setQuery] = useState('');
  const [selectedVariant, setSelectedVariant] = useState<PhoneVariant | null>(null);
  const [accessoryCategory, setAccessoryCategory] = useState<AccessoryCategory>('BACK_CASE');

  const [identifyingVariants, setIdentifyingVariants] = useState(false);
  const [candidateVariants, setCandidateVariants] = useState<PhoneVariant[] | null>(null);

  const [isResearching, setIsResearching] = useState(false);
  const [stages, setStages] = useState<StageState[]>(INITIAL_STAGES);
  const [researchTargetLabel, setResearchTargetLabel] = useState('');
  const [errorState, setErrorState] = useState<{ code: string; message: string } | null>(null);
  const [result, setResult] = useState<CompatibilitySearchResult | null>(null);

  // Filters
  const [brandFilter, setBrandFilter] = useState<BrandScopeFilter>('ALL');
  const [statusFilter, setStatusFilter] = useState<CompatibilityStatus | 'ALL'>('ALL');
  const [marketFilter, setMarketFilter] = useState<MarketFilter>('ALL');
  const [subtypeFilter, setSubtypeFilter] = useState<string>('ALL');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');

  // Modals
  const [compareModel, setCompareModel] = useState<CompatibleModelResult | null>(null);
  const [photoModalState, setPhotoModalState] = useState<{
    title: string;
    subtitle: string;
    photos: PhonePhotoSet;
  } | null>(null);
  const [sourcesModalState, setSourcesModalState] = useState<{
    title: string;
    evidenceSummary?: string;
    sources: SourceReference[];
    queriesExecuted?: string[];
    limitations?: string[];
    researchTimestamp?: string;
  } | null>(null);

  const [diagnostics, setDiagnostics] = useState<ApiDiagnosticsSnapshot | null>(null);
  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false);
  const [testingDiagnostics, setTestingDiagnostics] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const resultsAnchorRef = useRef<HTMLDivElement>(null);
  const activeStreamAbortRef = useRef<AbortController | null>(null);

  const fetchDiagnostics = async () => {
    try {
      const res = await fetch('/api/diagnostics');
      if (res.ok) {
        const data = (await res.json()) as ApiDiagnosticsSnapshot;
        setDiagnostics(data);
      }
    } catch {
      // Ignore transient diagnostics read error
    }
  };

  const handleRunDiagnosticsTest = async () => {
    setTestingDiagnostics(true);
    try {
      const res = await fetch('/api/diagnostics/test', { method: 'POST' });
      if (res.ok) {
        const data = (await res.json()) as ApiDiagnosticsSnapshot;
        setDiagnostics(data);
      }
    } catch {
      // Ignore transient error
    } finally {
      setTestingDiagnostics(false);
    }
  };

  useEffect(() => {
    void fetchDiagnostics();
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setCompareModel(null);
        setPhotoModalState(null);
        setSourcesModalState(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const resetFilters = () => {
    setBrandFilter('ALL');
    setStatusFilter('ALL');
    setMarketFilter('ALL');
    setSubtypeFilter('ALL');
  };

  const startCompatibilityStream = async (
    variant: PhoneVariant,
    category: AccessoryCategory
  ) => {
    activeStreamAbortRef.current?.abort();
    const controller = new AbortController();
    activeStreamAbortRef.current = controller;

    setCandidateVariants(null);
    setErrorState(null);
    setResult(null);
    resetFilters();
    setStages(INITIAL_STAGES.map((s) => ({ ...s, status: 'pending', detail: undefined })));
    setResearchTargetLabel(
      `${variant.brand} ${variant.modelName}${variant.network !== 'Unknown' ? ` ${variant.network}` : ''}${variant.releaseYear !== 'Unknown' ? ` (${variant.releaseYear})` : ''}`
    );
    setIsResearching(true);

    setTimeout(() => {
      resultsAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);

    try {
      const response = await fetch('/api/compatibility/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ variant, accessoryCategory: category }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errBody = await response.json().catch(() => null);
        setErrorState({
          code: errBody?.error?.code || 'HTTP_ERROR',
          message:
            errBody?.error?.message ||
            `Compatibility search failed with status ${response.status}.`,
        });
        setIsResearching(false);
        return;
      }

      const reader = response.body?.getReader();
      if (!reader) {
        setErrorState({
          code: 'STREAM_ERROR',
          message: 'Streaming response unavailable from server.',
        });
        setIsResearching(false);
        return;
      }

      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const chunks = buffer.split('\n\n');
        buffer = chunks.pop() || '';

        for (const chunk of chunks) {
          const line = chunk
            .split('\n')
            .find((l) => l.startsWith('data: '));
          if (!line) continue;

          try {
            const event = JSON.parse(line.slice(6)) as ResearchProgressEvent;
            if (event.type === 'stage' && event.stage && event.status) {
              setStages((prev) =>
                prev.map((s) =>
                  s.key === event.stage
                    ? { ...s, status: event.status!, detail: event.detail ?? s.detail }
                    : s
                )
              );
            } else if (event.type === 'result' && event.data) {
              setResult(event.data);
              setIsResearching(false);
              void fetchDiagnostics();
            } else if (event.type === 'error' && event.error) {
              setErrorState(event.error);
              setIsResearching(false);
              void fetchDiagnostics();
            }
          } catch {
            // Ignore malformed SSE lines
          }
        }
      }

      setIsResearching(false);
      void fetchDiagnostics();
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return;
      setErrorState({
        code: 'NETWORK_ERROR',
        message: 'Network connection interrupted during live research. Please retry.',
      });
      setIsResearching(false);
      void fetchDiagnostics();
    }
  };

  const handleSubmitSearch = async () => {
    const trimmed = query.trim();
    if (trimmed.length < 2) return;

    setErrorState(null);

    if (selectedVariant) {
      await startCompatibilityStream(selectedVariant, accessoryCategory);
      return;
    }

    // Identify variants first before launching compatibility search
    setIdentifyingVariants(true);
    setCandidateVariants(null);
    setResult(null);

    setTimeout(() => {
      resultsAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);

    try {
      const res = await fetch('/api/variants', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: trimmed }),
      });

      const data = await res.json().catch(() => null);

      if (!res.ok) {
        setErrorState({
          code: data?.error?.code || 'VARIANT_ERROR',
          message: data?.error?.message || 'Unable to identify smartphone variants right now.',
        });
        setIdentifyingVariants(false);
        void fetchDiagnostics();
        return;
      }

      const variants: PhoneVariant[] = data?.variants ?? [];
      if (!data?.valid || variants.length === 0) {
        setErrorState({
          code: 'INVALID_MODEL',
          message:
            data?.message ||
            `Could not verify "${trimmed}" as a smartphone model. Please include the brand and model name (e.g. "OPPO A57").`,
        });
        setIdentifyingVariants(false);
        void fetchDiagnostics();
        return;
      }

      setIdentifyingVariants(false);
      void fetchDiagnostics();

      if (variants.length === 1) {
        setSelectedVariant(variants[0]);
        await startCompatibilityStream(variants[0], accessoryCategory);
      } else {
        setCandidateVariants(variants);
      }
    } catch {
      setIdentifyingVariants(false);
      setErrorState({
        code: 'NETWORK_ERROR',
        message: 'Network failure while checking smartphone variants. Please retry.',
      });
      void fetchDiagnostics();
    }
  };

  const handleSelectVariantFromPanel = async (variant: PhoneVariant) => {
    setSelectedVariant(variant);
    setQuery(
      `${variant.brand} ${variant.modelName}${variant.network !== 'Unknown' ? ` ${variant.network}` : ''}${variant.releaseYear !== 'Unknown' ? ` (${variant.releaseYear})` : ''}`
    );
    await startCompatibilityStream(variant, accessoryCategory);
  };

  const availableSubtypes = useMemo(() => {
    const base =
      (result?.accessoryCategory ?? accessoryCategory) === 'BACK_CASE'
        ? DEFAULT_BACK_CASE_SUBTYPES
        : DEFAULT_SCREEN_GUARD_SUBTYPES;
    const set = new Set<string>(base);
    for (const m of result?.compatibleModels ?? []) {
      for (const s of m.compatibleSubtypes) {
        set.add(s);
      }
    }
    return Array.from(set);
  }, [result, accessoryCategory]);

  const filteredModels = useMemo(() => {
    const list = result?.compatibleModels ?? [];
    return list.filter((m) => {
      if (brandFilter === 'SAME_BRAND' && !m.isSameBrand) return false;
      if (brandFilter === 'DIFFERENT_BRANDS' && m.isSameBrand) return false;
      if (statusFilter !== 'ALL' && m.status !== statusFilter) return false;
      if (marketFilter !== 'ALL' && m.regionMarket !== marketFilter) return false;
      if (subtypeFilter !== 'ALL') {
        const subLower = subtypeFilter.toLowerCase();
        const matchesList = m.compatibleSubtypes.some((s) =>
          s.toLowerCase().includes(subLower)
        );
        const matchesBackBreakdown =
          m.backCaseSubtypeSupport &&
          ((subLower.includes('tpu') &&
            !/not compatible|no/i.test(m.backCaseSubtypeSupport.flexibleTpu)) ||
            (subLower.includes('silicone') &&
              !/not compatible|no/i.test(m.backCaseSubtypeSupport.silicone)) ||
            (subLower.includes('hard') &&
              !/not compatible|no/i.test(m.backCaseSubtypeSupport.rigidHardCase)));
        const matchesScreenBreakdown =
          m.screenGuardSubtypeSupport &&
          ((subLower.includes('clear') &&
            !/not compatible|no/i.test(m.screenGuardSubtypeSupport.clearTemperedGlass)) ||
            (subLower.includes('full-coverage') &&
              !/not compatible|no/i.test(m.screenGuardSubtypeSupport.fullCoverageTemperedGlass)) ||
            (subLower.includes('black-border') &&
              !/not compatible|no/i.test(m.screenGuardSubtypeSupport.blackBorderTemperedGlass)) ||
            (subLower.includes('privacy') &&
              !/not compatible|no/i.test(m.screenGuardSubtypeSupport.privacyGlass)) ||
            (subLower.includes('hydrogel') &&
              !/not compatible|no/i.test(m.screenGuardSubtypeSupport.hydrogelProtector)));
        if (!matchesList && !matchesBackBreakdown && !matchesScreenBreakdown) return false;
      }
      return true;
    });
  }, [result, brandFilter, statusFilter, marketFilter, subtypeFilter]);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleStartNewSearch = () => {
    scrollToSection('finder');
    setTimeout(() => {
      searchInputRef.current?.focus();
    }, 300);
  };

  return (
    <div className="min-h-screen flex flex-col bg-white dark:bg-[#070D19] text-slate-900 dark:text-slate-100 transition-colors">
      <Header onNavigate={scrollToSection} onStartSearch={handleStartNewSearch} />

      <main className="flex-1">
        <SearchHero
          query={query}
          onQueryChange={setQuery}
          selectedVariant={selectedVariant}
          onSelectVariant={setSelectedVariant}
          accessoryCategory={accessoryCategory}
          onSelectCategory={setAccessoryCategory}
          onSubmitSearch={handleSubmitSearch}
          isSearching={identifyingVariants || isResearching}
          isDark={isDark}
          onToggleTheme={() => setIsDark((prev) => !prev)}
          inputRef={searchInputRef}
        />

        <ApiDiagnosticsPanel
          diagnostics={diagnostics}
          isOpen={diagnosticsOpen}
          onToggleOpen={() => setDiagnosticsOpen((prev) => !prev)}
          isTesting={testingDiagnostics}
          onRunTest={() => void handleRunDiagnosticsTest()}
        />

        <div ref={resultsAnchorRef} className="scroll-mt-20">
          {identifyingVariants && (
            <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 mt-8">
              <div className="bg-white dark:bg-[#111B2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex items-center gap-4">
                <Loader2 className="w-5 h-5 text-blue-600 dark:text-blue-400 animate-spin shrink-0" />
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    Checking smartphone model variants...
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Verifying release years, 4G/5G editions, and Indian/global model numbers for &ldquo;{query}&rdquo;.
                  </div>
                </div>
              </div>
            </div>
          )}

          {candidateVariants && candidateVariants.length > 0 && !isResearching && (
            <VariantSelector
              query={query}
              variants={candidateVariants}
              accessoryCategory={accessoryCategory}
              onSelectVariant={handleSelectVariantFromPanel}
              onCancel={() => setCandidateVariants(null)}
            />
          )}

          {isResearching && (
            <ResearchProgress stages={stages} targetLabel={researchTargetLabel} />
          )}

          {errorState && !isResearching && !identifyingVariants && (
            <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 mt-8">
              <div className="bg-red-50/70 dark:bg-red-950/30 border border-red-200 dark:border-red-900 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-sm font-bold text-red-900 dark:text-red-200">
                      Unable to Complete Research
                    </h3>
                    <p className="text-sm text-red-800 dark:text-red-300 mt-1">
                      {errorState.message}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleSubmitSearch}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-red-600 hover:bg-red-700 text-white transition-colors cursor-pointer shrink-0 self-start sm:self-center"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Retry Search</span>
                </button>
              </div>
            </div>
          )}

          {result && !isResearching && (
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-10 mb-14 space-y-6">
              <SearchedPhoneCard
                variant={result.searchedPhone.variant}
                specs={result.searchedPhone.specs}
                photos={result.searchedPhone.photos}
                accessoryCategory={result.accessoryCategory}
                sourceUrls={result.searchedPhone.sourceUrls}
                matchCount={result.compatibleModels.length}
                researchTimestamp={result.researchTimestamp}
                onExpandPhoto={() =>
                  setPhotoModalState({
                    title: `${result.searchedPhone.variant.brand} ${result.searchedPhone.variant.modelName}`,
                    subtitle: `${result.searchedPhone.variant.releaseYear} · ${result.searchedPhone.variant.network} · ${result.searchedPhone.variant.region}`,
                    photos: result.searchedPhone.photos,
                  })
                }
                onViewAllSources={() =>
                  setSourcesModalState({
                    title: `${result.searchedPhone.variant.brand} ${result.searchedPhone.variant.modelName} — Complete Grounding Audit`,
                    sources: result.allGroundingSources,
                    queriesExecuted: result.searchQueriesExecuted,
                    limitations: result.searchLimitations,
                    researchTimestamp: result.researchTimestamp,
                  })
                }
              />

              {result.compatibleModels.length === 0 ? (
                <div className="bg-white dark:bg-[#111B2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center">
                  <SearchX className="w-9 h-9 text-slate-400 mx-auto mb-3" />
                  <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    No reliable compatible models found from available internet sources.
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 max-w-xl mx-auto mt-2">
                    HelixMatch only reports matches backed by live search evidence and physical specifications. Try checking another variant or switching between Back Case and Screen Guard.
                  </p>
                </div>
              ) : (
                <>
                  <FilterBar
                    accessoryCategory={result.accessoryCategory}
                    brandFilter={brandFilter}
                    onBrandFilterChange={setBrandFilter}
                    statusFilter={statusFilter}
                    onStatusFilterChange={setStatusFilter}
                    marketFilter={marketFilter}
                    onMarketFilterChange={setMarketFilter}
                    subtypeFilter={subtypeFilter}
                    onSubtypeFilterChange={setSubtypeFilter}
                    availableSubtypes={availableSubtypes}
                    viewMode={viewMode}
                    onViewModeChange={setViewMode}
                    totalShown={filteredModels.length}
                    totalCount={result.compatibleModels.length}
                  />

                  {filteredModels.length === 0 ? (
                    <div className="bg-white dark:bg-[#111B2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center">
                      <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                        No models match the currently active filter combination.
                      </p>
                      <button
                        type="button"
                        onClick={resetFilters}
                        className="mt-3 px-4 py-2 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
                      >
                        Reset All Filters
                      </button>
                    </div>
                  ) : (
                    <div
                      className={
                        viewMode === 'grid'
                          ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6'
                          : 'flex flex-col gap-4'
                      }
                    >
                      {filteredModels.map((model) => (
                        <CompatibleModelCard
                          key={model.id}
                          model={model}
                          viewMode={viewMode}
                          onCompare={setCompareModel}
                          onViewSources={(m) =>
                            setSourcesModalState({
                              title: `${m.brand} ${m.modelName}`,
                              evidenceSummary: m.supportingEvidence,
                              sources: m.sourceUrls,
                              researchTimestamp: result.researchTimestamp,
                            })
                          }
                          onExpandPhoto={(m) =>
                            setPhotoModalState({
                              title: `${m.brand} ${m.modelName}`,
                              subtitle: `${m.releaseYear} · ${m.networkVariant} · ${m.regionMarket === 'INDIA' ? 'India Market' : 'Worldwide'}`,
                              photos: m.photos,
                            })
                          }
                        />
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        <InfoSections isDark={isDark} onToggleTheme={() => setIsDark((prev) => !prev)} />
      </main>

      {compareModel && result && (
        <ComparisonModal
          searchedPhone={result.searchedPhone}
          targetModel={compareModel}
          onClose={() => setCompareModel(null)}
        />
      )}

      {photoModalState && (
        <PhotoModal
          title={photoModalState.title}
          subtitle={photoModalState.subtitle}
          photos={photoModalState.photos}
          onClose={() => setPhotoModalState(null)}
        />
      )}

      {sourcesModalState && (
        <SourcesModal
          title={sourcesModalState.title}
          evidenceSummary={sourcesModalState.evidenceSummary}
          sources={sourcesModalState.sources}
          queriesExecuted={sourcesModalState.queriesExecuted}
          limitations={sourcesModalState.limitations}
          researchTimestamp={sourcesModalState.researchTimestamp}
          onClose={() => setSourcesModalState(null)}
        />
      )}
    </div>
  );
}
