import { ArrowRight, Check } from 'lucide-react';
import type { AccessoryCategory, PhoneVariant } from '../types/compatibility';

interface VariantSelectorProps {
  query: string;
  variants: PhoneVariant[];
  accessoryCategory: AccessoryCategory;
  onSelectVariant: (variant: PhoneVariant) => void;
  onCancel: () => void;
}

export function VariantSelector({
  query,
  variants,
  accessoryCategory,
  onSelectVariant,
  onCancel,
}: VariantSelectorProps) {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 mt-8">
      <div className="bg-white dark:bg-[#111B2E] border border-blue-200 dark:border-blue-800/80 rounded-2xl p-5 sm:p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Select the Exact Smartphone Variant
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
              Multiple variants match <span className="font-semibold">&ldquo;{query}&rdquo;</span>. Different release years, 4G/5G editions, and regional SKUs often have different camera bumps or screen dimensions.
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white self-start sm:self-center cursor-pointer"
          >
            Dismiss
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 mt-4">
          {variants.map((variant) => (
            <button
              key={variant.id}
              type="button"
              onClick={() => onSelectVariant(variant)}
              className="text-left p-4 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/60 dark:bg-[#0B1324] hover:border-blue-600 dark:hover:border-blue-500 hover:bg-blue-50/40 dark:hover:bg-blue-950/20 transition-all cursor-pointer group flex items-start justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-display font-bold text-base text-slate-900 dark:text-white">
                    {variant.brand} {variant.modelName}
                  </span>
                  {variant.marketPriority === 'INDIA' && (
                    <span className="text-xs font-semibold text-orange-600 dark:text-orange-400">
                      India Market
                    </span>
                  )}
                </div>

                <div className="mt-1.5 text-xs text-slate-600 dark:text-slate-300 flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span>Year: {variant.releaseYear}</span>
                  <span aria-hidden="true">·</span>
                  <span>Network: {variant.network}</span>
                  <span aria-hidden="true">·</span>
                  <span>Region: {variant.region}</span>
                </div>

                <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span>
                    Model No: <span className="font-mono">{variant.modelNumber}</span>
                  </span>
                  {variant.alternativeNames.length > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>Also known as: {variant.alternativeNames.join(', ')}</span>
                    </>
                  )}
                </div>
              </div>

              <div className="shrink-0 mt-1 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-blue-600 dark:text-blue-400 group-hover:bg-blue-600 group-hover:text-white group-hover:border-blue-600 transition-colors">
                <span>
                  Search {accessoryCategory === 'BACK_CASE' ? 'Cases' : 'Glass'}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </button>
          ))}
        </div>

        <div className="mt-4 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <Check className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
          <span>Selecting a variant starts live Serper web research and compatibility analysis immediately.</span>
        </div>
      </div>
    </div>
  );
}
