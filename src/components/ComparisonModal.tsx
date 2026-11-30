import { X } from 'lucide-react';
import type {
  CompatibilitySearchResult,
  CompatibleModelResult,
} from '../types/compatibility';
import { compareSpecValues, isSafeHref, STATUS_META } from '../utils/compatibilityUi';

interface ComparisonModalProps {
  searchedPhone: CompatibilitySearchResult['searchedPhone'];
  targetModel: CompatibleModelResult;
  onClose: () => void;
}

export function ComparisonModal({
  searchedPhone,
  targetModel,
  onClose,
}: ComparisonModalProps) {
  const searchedName = `${searchedPhone.variant.brand} ${searchedPhone.variant.modelName}`;
  const targetName = `${targetModel.brand} ${targetModel.modelName}`;
  const statusMeta = STATUS_META[targetModel.status];

  const rows: Array<{ label: string; a: string; b: string }> = [
    { label: 'Height', a: searchedPhone.specs.heightMm, b: targetModel.specs.heightMm },
    { label: 'Width', a: searchedPhone.specs.widthMm, b: targetModel.specs.widthMm },
    { label: 'Thickness', a: searchedPhone.specs.thicknessMm, b: targetModel.specs.thicknessMm },
    { label: 'Display Size', a: searchedPhone.specs.displaySize, b: targetModel.specs.displaySize },
    {
      label: 'Aspect Ratio',
      a: searchedPhone.specs.displayAspectRatio,
      b: targetModel.specs.displayAspectRatio,
    },
    { label: 'Body Shape', a: searchedPhone.specs.bodyShape, b: targetModel.specs.bodyShape },
    { label: 'Corner Radius', a: searchedPhone.specs.cornerRadius, b: targetModel.specs.cornerRadius },
    { label: 'Camera Layout', a: searchedPhone.specs.cameraLayout, b: targetModel.specs.cameraLayout },
    {
      label: 'Notch & Front Glass',
      a: searchedPhone.specs.frontGlassAndNotch,
      b: targetModel.specs.frontGlassAndNotch,
    },
    {
      label: 'Button Positions',
      a: searchedPhone.specs.buttonPositions,
      b: targetModel.specs.buttonPositions,
    },
    {
      label: 'Ports & Cutouts',
      a: searchedPhone.specs.portAndCutoutPositions,
      b: targetModel.specs.portAndCutoutPositions,
    },
  ];

  const renderPhotoBox = (url: string | null, label: string) => (
    <div className="h-44 sm:h-52 rounded-xl bg-slate-50 dark:bg-[#0B1324] border border-slate-200 dark:border-slate-800 flex items-center justify-center p-3">
      {url && isSafeHref(url) ? (
        <img
          src={url}
          alt={label}
          referrerPolicy="no-referrer"
          className="max-h-full max-w-full w-auto h-auto object-contain"
        />
      ) : (
        <span className="text-xs text-slate-500 dark:text-slate-400 text-center px-2">
          Reference image unavailable
        </span>
      )}
    </div>
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Compare ${searchedName} with ${targetName}`}
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl max-h-[90vh] overflow-y-auto bg-white dark:bg-[#111B2E] border border-slate-200 dark:border-slate-700 rounded-2xl shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 bg-white/95 dark:bg-[#111B2E]/95 backdrop-blur-sm px-5 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white truncate">
              Side-by-Side Comparison
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {searchedName} vs {targetName} ·{' '}
              <span className="font-semibold">{statusMeta.label}</span>
            </p>
          </div>
          <button
            type="button"
            aria-label="Close comparison"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-3">
              <div className="text-sm font-bold text-slate-900 dark:text-white">
                {searchedName} (Searched)
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">Front View</div>
                  {renderPhotoBox(
                    searchedPhone.photos.frontImageUrl,
                    `${searchedName} front view`
                  )}
                </div>
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">Rear View</div>
                  {renderPhotoBox(
                    searchedPhone.photos.rearImageUrl,
                    `${searchedName} rear view`
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <div className="text-sm font-bold text-slate-900 dark:text-white">
                {targetName} (Candidate)
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">Front View</div>
                  {renderPhotoBox(targetModel.photos.frontImageUrl, `${targetName} front view`)}
                </div>
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">Rear View</div>
                  {renderPhotoBox(targetModel.photos.rearImageUrl, `${targetName} rear view`)}
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-xs bg-emerald-100 border border-emerald-400 dark:bg-emerald-950 dark:border-emerald-700" />
              Matching Specification
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-xs bg-red-100 border border-red-400 dark:bg-red-950 dark:border-red-700" />
              Confirmed Difference
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-xs bg-slate-100 border border-slate-300 dark:bg-slate-800 dark:border-slate-700" />
              Unknown / Unverified
            </span>
          </div>

          <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 dark:bg-[#0B1324] border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300">
                  <th className="py-3 px-4 w-44">Specification</th>
                  <th className="py-3 px-4">{searchedName}</th>
                  <th className="py-3 px-4">{targetName}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {rows.map((row) => {
                  const cmp = compareSpecValues(row.a, row.b);
                  const rowBg =
                    cmp === 'match'
                      ? 'bg-emerald-50/70 dark:bg-emerald-950/25 text-emerald-950 dark:text-emerald-200'
                      : cmp === 'diff'
                        ? 'bg-red-50/70 dark:bg-red-950/25 text-red-950 dark:text-red-200'
                        : 'text-slate-800 dark:text-slate-200';

                  return (
                    <tr key={row.label} className={rowBg}>
                      <td className="py-3 px-4 font-medium text-xs text-slate-700 dark:text-slate-300">
                        {row.label}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs">{row.a}</td>
                      <td className="py-3 px-4 font-mono text-xs">{row.b}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="bg-slate-50 dark:bg-[#0B1324] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2 text-sm">
            <div className="font-semibold text-slate-900 dark:text-white">
              Known Accessory Compatibility Differences
            </div>
            {targetModel.importantDifferences.length > 0 ? (
              <ul className="list-disc pl-5 space-y-1 text-slate-700 dark:text-slate-300 text-xs">
                {targetModel.importantDifferences.map((diff, idx) => (
                  <li key={idx}>{diff}</li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-slate-600 dark:text-slate-400">
                No major structural differences documented in retrieved sources, though physical tolerance testing is advised for rigid accessories.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
