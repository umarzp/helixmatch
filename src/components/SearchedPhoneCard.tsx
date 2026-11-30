import { ExternalLink, FileText, Layers } from 'lucide-react';
import type {
  AccessoryCategory,
  PhonePhotoSet,
  PhoneVariant,
  PhysicalSpecs,
  SourceReference,
} from '../types/compatibility';
import { isSafeHref } from '../utils/compatibilityUi';
import { PhonePhotoFrame } from './PhonePhotoFrame';

interface SearchedPhoneCardProps {
  variant: PhoneVariant;
  specs: PhysicalSpecs;
  photos: PhonePhotoSet;
  accessoryCategory: AccessoryCategory;
  sourceUrls: SourceReference[];
  matchCount: number;
  researchTimestamp: string;
  onExpandPhoto: () => void;
  onViewAllSources: () => void;
}

export function SearchedPhoneCard({
  variant,
  specs,
  photos,
  accessoryCategory,
  sourceUrls,
  matchCount,
  researchTimestamp,
  onExpandPhoto,
  onViewAllSources,
}: SearchedPhoneCardProps) {
  const fullName = `${variant.brand} ${variant.modelName}`;
  const formattedTime = new Date(researchTimestamp).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <section className="bg-white dark:bg-[#111B2E] border border-blue-200 dark:border-blue-800/70 rounded-2xl p-5 sm:p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-blue-600 dark:text-blue-400">
          <span>Reference Device</span>
          <span aria-hidden="true">·</span>
          <span>
            {accessoryCategory === 'BACK_CASE'
              ? 'Back Case Research'
              : 'Screen Guard / Tempered Glass Research'}
          </span>
          <span aria-hidden="true">·</span>
          <span className="text-slate-500 dark:text-slate-400 font-normal">
            Researched at {formattedTime}
          </span>
        </div>

        <button
          type="button"
          onClick={onViewAllSources}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer"
        >
          <FileText className="w-3.5 h-3.5" />
          <span>Research Audit &amp; Sources</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-5 items-start">
        <div className="lg:col-span-4">
          <PhonePhotoFrame
            modelTitle={fullName}
            photos={photos}
            prioritizeCategory={accessoryCategory}
            onExpand={onExpandPhoto}
          />
        </div>

        <div className="lg:col-span-8 flex flex-col gap-4">
          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                {fullName}
              </h2>
              <span className="text-sm font-semibold text-blue-600 dark:text-blue-400">
                {matchCount} evaluated model{matchCount === 1 ? '' : 's'}
              </span>
            </div>

            <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-slate-600 dark:text-slate-300">
              <span>Release Year: {variant.releaseYear}</span>
              <span aria-hidden="true">·</span>
              <span>Variant: {variant.network}</span>
              <span aria-hidden="true">·</span>
              <span>Region: {variant.region}</span>
              {variant.modelNumber !== 'Unknown' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    Model No: <span className="font-mono text-xs">{variant.modelNumber}</span>
                  </span>
                </>
              )}
            </div>

            {variant.alternativeNames.length > 0 && (
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Alternative / Regional Names: {variant.alternativeNames.join(', ')}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800/80">
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Height × Width × Thickness</div>
              <div className="text-sm font-mono font-medium text-slate-900 dark:text-white mt-0.5">
                {specs.heightMm} × {specs.widthMm} × {specs.thicknessMm}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Display Size</div>
              <div className="text-sm font-mono font-medium text-slate-900 dark:text-white mt-0.5">
                {specs.displaySize}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Aspect Ratio</div>
              <div className="text-sm font-mono font-medium text-slate-900 dark:text-white mt-0.5">
                {specs.displayAspectRatio}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Body Shape</div>
              <div className="text-sm font-medium text-slate-900 dark:text-white mt-0.5">
                {specs.bodyShape}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-slate-50 dark:bg-[#0B1324] rounded-xl p-3.5 border border-slate-200/80 dark:border-slate-800">
            <div>
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                Camera &amp; Flash Layout:
              </span>{' '}
              <span className="text-slate-600 dark:text-slate-300">{specs.cameraLayout}</span>
            </div>
            <div>
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                Front Glass &amp; Notch:
              </span>{' '}
              <span className="text-slate-600 dark:text-slate-300">{specs.frontGlassAndNotch}</span>
            </div>
            <div>
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                Buttons &amp; Fingerprint:
              </span>{' '}
              <span className="text-slate-600 dark:text-slate-300">{specs.buttonPositions}</span>
            </div>
            <div>
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                Ports, Speakers &amp; Jack:
              </span>{' '}
              <span className="text-slate-600 dark:text-slate-300">{specs.portAndCutoutPositions}</span>
            </div>
          </div>

          {sourceUrls.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs pt-1">
              <span className="inline-flex items-center gap-1 font-medium text-slate-500 dark:text-slate-400">
                <Layers className="w-3.5 h-3.5" />
                Spec Sources:
              </span>
              {sourceUrls.slice(0, 4).map(
                (src, i) =>
                  isSafeHref(src.url) && (
                    <a
                      key={`${src.url}-${i}`}
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline truncate max-w-[220px]"
                    >
                      <span className="truncate">{src.domain || src.title}</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  )
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
