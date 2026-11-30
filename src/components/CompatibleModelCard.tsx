import {
  AlertTriangle,
  CheckCircle2,
  Columns2,
  FileSearch,
  HelpCircle,
  Maximize2,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import type { CompatibleModelResult, CompatibilityStatus } from '../types/compatibility';
import { STATUS_META } from '../utils/compatibilityUi';
import type { ViewMode } from './FilterBar';
import { PhonePhotoFrame } from './PhonePhotoFrame';

interface CompatibleModelCardProps {
  model: CompatibleModelResult;
  viewMode: ViewMode;
  onViewSources: (model: CompatibleModelResult) => void;
  onCompare: (model: CompatibleModelResult) => void;
  onExpandPhoto: (model: CompatibleModelResult) => void;
}

function StatusIcon({ status }: { status: CompatibilityStatus }) {
  switch (status) {
    case 'VERIFIED_FIT':
      return <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />;
    case 'SUPPLIER_CONFIRMED':
      return <ShieldCheck className="w-3.5 h-3.5 shrink-0" />;
    case 'POSSIBLE_FIT':
      return <AlertTriangle className="w-3.5 h-3.5 shrink-0" />;
    case 'NOT_COMPATIBLE':
      return <XCircle className="w-3.5 h-3.5 shrink-0" />;
    default:
      return <HelpCircle className="w-3.5 h-3.5 shrink-0" />;
  }
}

export function CompatibleModelCard({
  model,
  viewMode,
  onViewSources,
  onCompare,
  onExpandPhoto,
}: CompatibleModelCardProps) {
  const statusMeta = STATUS_META[model.status];
  const fullName = `${model.brand} ${model.modelName}`;
  const isList = viewMode === 'list';

  return (
    <article
      className={`bg-white dark:bg-[#111B2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex ${
        isList ? 'flex-col md:flex-row gap-6 items-start' : 'flex-col gap-4'
      } hover:border-slate-300 dark:hover:border-slate-700 transition-colors`}
    >
      <div className={isList ? 'w-full md:w-56 shrink-0' : 'w-full'}>
        <PhonePhotoFrame
          modelTitle={fullName}
          photos={model.photos}
          prioritizeCategory={model.accessoryCategory}
          onExpand={() => onExpandPhoto(model)}
          compact
        />
      </div>

      <div className="flex-1 min-w-0 flex flex-col gap-3 w-full">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-1.5">
              <span className="font-semibold text-slate-700 dark:text-slate-300">{model.brand}</span>
              <span aria-hidden="true">·</span>
              <span>{model.releaseYear}</span>
              <span aria-hidden="true">·</span>
              <span>{model.networkVariant}</span>
              <span aria-hidden="true">·</span>
              <span>{model.regionMarket === 'INDIA' ? 'India Market' : 'Worldwide'}</span>
              {model.isRebrandedEquivalent && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-orange-600 dark:text-orange-400 font-medium">
                    Rebranded Twin
                  </span>
                </>
              )}
            </div>
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white mt-0.5">
              {fullName}
            </h3>
          </div>

          <div
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-semibold whitespace-nowrap shrink-0 ${statusMeta.badgeClass}`}
          >
            <StatusIcon status={model.status} />
            <span>{statusMeta.label}</span>
          </div>
        </div>

        <div className="text-xs text-slate-600 dark:text-slate-300 flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-semibold text-slate-800 dark:text-slate-200">
            {model.accessoryCategory === 'BACK_CASE' ? 'Back Case' : 'Screen Guard'}:
          </span>
          <span>
            {model.compatibleSubtypes.length > 0
              ? model.compatibleSubtypes.join(' / ')
              : 'See material breakdown below'}
          </span>
          {model.specs.heightMm !== 'Unknown' && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono">
                {model.specs.heightMm} × {model.specs.widthMm} × {model.specs.thicknessMm}
              </span>
            </>
          )}
        </div>

        <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
          {model.compatibilityExplanation}
        </p>

        {model.backCaseSubtypeSupport && (
          <div className="grid grid-cols-3 gap-2 text-xs bg-slate-50 dark:bg-[#0B1324] rounded-xl p-3 border border-slate-200/80 dark:border-slate-800">
            <div>
              <div className="text-slate-500 dark:text-slate-400">Flexible TPU</div>
              <div className="font-semibold text-slate-900 dark:text-white mt-0.5">
                {model.backCaseSubtypeSupport.flexibleTpu || 'Unknown'}
              </div>
            </div>
            <div>
              <div className="text-slate-500 dark:text-slate-400">Silicone</div>
              <div className="font-semibold text-slate-900 dark:text-white mt-0.5">
                {model.backCaseSubtypeSupport.silicone || 'Unknown'}
              </div>
            </div>
            <div>
              <div className="text-slate-500 dark:text-slate-400">Rigid Hard Case</div>
              <div className="font-semibold text-slate-900 dark:text-white mt-0.5">
                {model.backCaseSubtypeSupport.rigidHardCase || 'Unknown'}
              </div>
            </div>
          </div>
        )}

        {model.screenGuardSubtypeSupport && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs bg-slate-50 dark:bg-[#0B1324] rounded-xl p-3 border border-slate-200/80 dark:border-slate-800">
            <div>
              <div className="text-slate-500 dark:text-slate-400">Clear Tempered</div>
              <div className="font-semibold text-slate-900 dark:text-white mt-0.5">
                {model.screenGuardSubtypeSupport.clearTemperedGlass || 'Unknown'}
              </div>
            </div>
            <div>
              <div className="text-slate-500 dark:text-slate-400">Full-Coverage</div>
              <div className="font-semibold text-slate-900 dark:text-white mt-0.5">
                {model.screenGuardSubtypeSupport.fullCoverageTemperedGlass || 'Unknown'}
              </div>
            </div>
            <div>
              <div className="text-slate-500 dark:text-slate-400">Black-Border</div>
              <div className="font-semibold text-slate-900 dark:text-white mt-0.5">
                {model.screenGuardSubtypeSupport.blackBorderTemperedGlass || 'Unknown'}
              </div>
            </div>
            <div>
              <div className="text-slate-500 dark:text-slate-400">Privacy Glass</div>
              <div className="font-semibold text-slate-900 dark:text-white mt-0.5">
                {model.screenGuardSubtypeSupport.privacyGlass || 'Unknown'}
              </div>
            </div>
            <div>
              <div className="text-slate-500 dark:text-slate-400">Hydrogel</div>
              <div className="font-semibold text-slate-900 dark:text-white mt-0.5">
                {model.screenGuardSubtypeSupport.hydrogelProtector || 'Unknown'}
              </div>
            </div>
          </div>
        )}

        <div className="space-y-1.5 text-xs">
          <div>
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              Supporting Evidence:{' '}
            </span>
            <span className="text-slate-600 dark:text-slate-300">{model.supportingEvidence}</span>
          </div>
          {model.importantDifferences.length > 0 && (
            <div>
              <span className="font-semibold text-orange-700 dark:text-orange-400">
                Important Differences:{' '}
              </span>
              <span className="text-slate-600 dark:text-slate-300">
                {model.importantDifferences.join('; ')}
              </span>
            </div>
          )}
        </div>

        <div className="mt-auto pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onCompare(model)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Columns2 className="w-3.5 h-3.5" />
            <span>Compare Models</span>
          </button>

          <button
            type="button"
            onClick={() => onViewSources(model)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <FileSearch className="w-3.5 h-3.5" />
            <span>View Sources ({model.sourceUrls.length})</span>
          </button>

          <button
            type="button"
            onClick={() => onExpandPhoto(model)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>Expand Photo</span>
          </button>
        </div>
      </div>
    </article>
  );
}
