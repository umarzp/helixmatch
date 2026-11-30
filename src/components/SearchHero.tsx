import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  Moon,
  Search,
  Shield,
  Smartphone,
  Sun,
  X,
} from 'lucide-react';
import type { AccessoryCategory, PhoneVariant } from '../types/compatibility';

interface SearchHeroProps {
  query: string;
  onQueryChange: (q: string) => void;
  selectedVariant: PhoneVariant | null;
  onSelectVariant: (variant: PhoneVariant | null) => void;
  accessoryCategory: AccessoryCategory;
  onSelectCategory: (cat: AccessoryCategory) => void;
  onSubmitSearch: () => void;
  isSearching: boolean;
  isDark: boolean;
  onToggleTheme: () => void;
  inputRef?: React.RefObject<HTMLInputElement | null>;
}

const QUICK_MODELS = ['OPPO A57', 'Redmi Note 13', 'Samsung Galaxy A55', 'Vivo T3'];

export function SearchHero({
  query,
  onQueryChange,
  selectedVariant,
  onSelectVariant,
  accessoryCategory,
  onSelectCategory,
  onSubmitSearch,
  isSearching,
  isDark,
  onToggleTheme,
  inputRef,
}: SearchHeroProps) {
  const [suggestions, setSuggestions] = useState<PhoneVariant[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 3 || selectedVariant) {
      setSuggestions([]);
      setLoadingSuggestions(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoadingSuggestions(true);
      try {
        const res = await fetch(`/api/suggest?q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal,
        });
        if (res.ok) {
          const data = (await res.json()) as { suggestions?: PhoneVariant[] };
          setSuggestions(data.suggestions ?? []);
          setDropdownOpen((data.suggestions?.length ?? 0) > 0);
        }
      } catch {
        // Ignore abort / transient suggest errors
      } finally {
        setLoadingSuggestions(false);
      }
    }, 450);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, selectedVariant]);

  const handleInputChange = (value: string) => {
    onQueryChange(value);
    if (selectedVariant) {
      onSelectVariant(null);
    }
  };

  const handlePickSuggestion = (variant: PhoneVariant) => {
    onSelectVariant(variant);
    onQueryChange(
      `${variant.brand} ${variant.modelName}${variant.network !== 'Unknown' ? ` ${variant.network}` : ''}${variant.releaseYear !== 'Unknown' ? ` (${variant.releaseYear})` : ''}`
    );
    setDropdownOpen(false);
  };

  const handleQuickModel = (model: string) => {
    onSelectVariant(null);
    onQueryChange(model);
    setDropdownOpen(false);
  };

  return (
    <section
      id="home"
      className="relative overflow-hidden border-b border-slate-200 dark:border-slate-800 bg-gradient-to-b from-slate-50 via-white to-white dark:from-[#0B1324] dark:via-[#070D19] dark:to-[#070D19]"
    >
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-14 sm:pt-14 sm:pb-16">
        <div className="flex items-center justify-between gap-4 mb-8">
          <p className="text-sm font-medium text-blue-600 dark:text-blue-400 tracking-tight">
            One Search. Multiple Matches.
          </p>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {isDark ? <Sun className="w-3.5 h-3.5 text-orange-400" /> : <Moon className="w-3.5 h-3.5 text-slate-600" />}
            <span>{isDark ? 'Light Mode' : 'Dark Mode'}</span>
          </button>
        </div>

        <div className="text-center max-w-3xl mx-auto mb-9">
          <h1
            className="font-display font-extrabold tracking-tight text-slate-900 dark:text-white mb-4"
            style={{
              fontSize: 'clamp(2.25rem, 4.4vw, 3.6rem)',
              lineHeight: 1.08,
              textWrap: 'balance',
            }}
          >
            Find the Perfect Accessory Match.
          </h1>
          <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl mx-auto">
            Discover compatible phone cases and screen protectors across multiple smartphone brands with AI-powered live research.
          </p>
        </div>

        <div
          id="finder"
          className="bg-white dark:bg-[#111B2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-6 shadow-sm"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setDropdownOpen(false);
              onSubmitSearch();
            }}
            className="flex flex-col gap-5"
          >
            <div ref={containerRef} className="relative">
              <label htmlFor="phone-search-input" className="sr-only">
                Search smartphone brand or model name
              </label>
              <div className="relative flex items-center">
                <Search className="w-5 h-5 text-slate-400 dark:text-slate-500 absolute left-4 pointer-events-none" />
                <input
                  ref={inputRef}
                  id="phone-search-input"
                  type="text"
                  value={query}
                  onChange={(e) => handleInputChange(e.target.value)}
                  onFocus={() => {
                    if (suggestions.length > 0 && !selectedVariant) {
                      setDropdownOpen(true);
                    }
                  }}
                  placeholder="Search phone model — e.g. OPPO A57"
                  autoComplete="off"
                  className="w-full h-14 pl-12 pr-24 rounded-full bg-slate-50 dark:bg-[#0B1324] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 text-base focus:outline-none focus:border-blue-600 dark:focus:border-blue-500 focus:ring-2 focus:ring-blue-600/20 transition-all"
                />
                <div className="absolute right-4 flex items-center gap-2">
                  {loadingSuggestions && (
                    <Loader2 className="w-4 h-4 text-blue-600 dark:text-blue-400 animate-spin" />
                  )}
                  {query && (
                    <button
                      type="button"
                      aria-label="Clear search"
                      onClick={() => {
                        onQueryChange('');
                        onSelectVariant(null);
                        setSuggestions([]);
                        setDropdownOpen(false);
                      }}
                      className="p-1.5 rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {selectedVariant && (
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/80 text-xs">
                  <div className="flex items-center gap-2 text-blue-900 dark:text-blue-200">
                    <CheckCircle2 className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                    <span className="font-semibold">Selected Variant:</span>
                    <span>
                      {selectedVariant.brand} {selectedVariant.modelName}
                      {selectedVariant.network !== 'Unknown' ? ` · ${selectedVariant.network}` : ''}
                      {selectedVariant.releaseYear !== 'Unknown' ? ` · ${selectedVariant.releaseYear}` : ''}
                      {selectedVariant.region ? ` · ${selectedVariant.region}` : ''}
                      {selectedVariant.modelNumber !== 'Unknown'
                        ? ` · ${selectedVariant.modelNumber}`
                        : ''}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectVariant(null)}
                    className="text-blue-700 dark:text-blue-300 hover:underline font-medium cursor-pointer"
                  >
                    Change variant
                  </button>
                </div>
              )}

              {dropdownOpen && suggestions.length > 0 && (
                <div className="absolute z-30 left-0 right-0 mt-2 rounded-xl bg-white dark:bg-[#111B2E] border border-slate-200 dark:border-slate-700 shadow-lg overflow-hidden">
                  <div className="px-3.5 py-2 border-b border-slate-100 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                    Matching smartphone models (live lookup)
                  </div>
                  <ul className="divide-y divide-slate-100 dark:divide-slate-800 max-h-72 overflow-y-auto">
                    {suggestions.map((item) => (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => handlePickSuggestion(item)}
                          className="w-full text-left px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors flex items-center justify-between gap-3 cursor-pointer"
                        >
                          <div>
                            <div className="text-sm font-semibold text-slate-900 dark:text-white">
                              {item.brand} {item.modelName}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex flex-wrap items-center gap-1.5">
                              <span>{item.releaseYear}</span>
                              <span aria-hidden="true">·</span>
                              <span>{item.network}</span>
                              <span aria-hidden="true">·</span>
                              <span>{item.region}</span>
                              {item.modelNumber !== 'Unknown' && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono">{item.modelNumber}</span>
                                </>
                              )}
                            </div>
                          </div>
                          <span className="text-xs font-medium text-blue-600 dark:text-blue-400 shrink-0">
                            Select
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <button
                type="button"
                onClick={() => onSelectCategory('BACK_CASE')}
                aria-pressed={accessoryCategory === 'BACK_CASE'}
                className={`text-left p-4 rounded-xl border transition-all cursor-pointer flex items-start gap-3.5 ${
                  accessoryCategory === 'BACK_CASE'
                    ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40 dark:border-blue-500 ring-1 ring-blue-600/30'
                    : 'border-slate-200 dark:border-slate-700/80 bg-slate-50/60 dark:bg-[#0B1324]/70 hover:border-slate-300 dark:hover:border-slate-600'
                }`}
              >
                <div
                  className={`p-2.5 rounded-lg shrink-0 ${
                    accessoryCategory === 'BACK_CASE'
                      ? 'bg-blue-600 text-white'
                      : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <Smartphone className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-display font-bold text-base text-slate-900 dark:text-white">
                      Back Case
                    </span>
                    {accessoryCategory === 'BACK_CASE' && (
                      <span className="text-xs font-semibold text-orange-600 dark:text-orange-400">
                        Selected
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                    Checks body dimensions, camera island, flash, buttons, ports &amp; TPU/silicone/hard case fit.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onSelectCategory('SCREEN_GUARD')}
                aria-pressed={accessoryCategory === 'SCREEN_GUARD'}
                className={`text-left p-4 rounded-xl border transition-all cursor-pointer flex items-start gap-3.5 ${
                  accessoryCategory === 'SCREEN_GUARD'
                    ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40 dark:border-blue-500 ring-1 ring-blue-600/30'
                    : 'border-slate-200 dark:border-slate-700/80 bg-slate-50/60 dark:bg-[#0B1324]/70 hover:border-slate-300 dark:hover:border-slate-600'
                }`}
              >
                <div
                  className={`p-2.5 rounded-lg shrink-0 ${
                    accessoryCategory === 'SCREEN_GUARD'
                      ? 'bg-blue-600 text-white'
                      : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <Shield className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-display font-bold text-base text-slate-900 dark:text-white">
                      Screen Guard
                    </span>
                    {accessoryCategory === 'SCREEN_GUARD' && (
                      <span className="text-xs font-semibold text-orange-600 dark:text-orange-400">
                        Selected
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                    Checks flat/curved glass, notch/punch-hole, bezels &amp; clear/full-coverage/privacy/hydrogel types.
                  </p>
                </div>
              </button>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-slate-500 dark:text-slate-400">
                <span>Try searching:</span>
                {QUICK_MODELS.map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => handleQuickModel(sample)}
                    className="text-slate-700 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 underline underline-offset-2 cursor-pointer"
                  >
                    {sample}
                  </button>
                ))}
              </div>

              <button
                type="submit"
                disabled={isSearching || query.trim().length < 2}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-sm"
              >
                {isSearching ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Researching Live...</span>
                  </>
                ) : (
                  <>
                    <Search className="w-4 h-4" />
                    <span>Find Compatible Models</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}
