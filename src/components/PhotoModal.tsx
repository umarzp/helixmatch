import { ExternalLink, ImageOff, X } from 'lucide-react';
import type { PhonePhotoSet } from '../types/compatibility';
import { isSafeHref } from '../utils/compatibilityUi';

interface PhotoModalProps {
  title: string;
  subtitle: string;
  photos: PhonePhotoSet;
  onClose: () => void;
}

export function PhotoModal({ title, subtitle, photos, onClose }: PhotoModalProps) {
  const hasSeparateViews =
    Boolean(photos.frontImageUrl) &&
    Boolean(photos.rearImageUrl) &&
    photos.frontImageUrl !== photos.rearImageUrl;

  const renderPanel = (url: string | null, heading: string, caption: string | null) => (
    <div className="flex flex-col gap-2">
      <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">{heading}</div>
      <div className="h-80 sm:h-96 rounded-xl bg-slate-50 dark:bg-[#0B1324] border border-slate-200 dark:border-slate-800 flex items-center justify-center p-4">
        {url && isSafeHref(url) ? (
          <img
            src={url}
            alt={caption || `${title} ${heading}`}
            referrerPolicy="no-referrer"
            className="max-h-full max-w-full w-auto h-auto object-contain"
          />
        ) : (
          <div className="flex flex-col items-center gap-2 text-slate-500 dark:text-slate-400">
            <ImageOff className="w-8 h-8" />
            <span className="text-xs">Reference image unavailable</span>
          </div>
        )}
      </div>
      {caption && <p className="text-xs text-slate-500 dark:text-slate-400">{caption}</p>}
    </div>
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${title} enlarged reference photographs`}
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[90vh] overflow-y-auto bg-white dark:bg-[#111B2E] border border-slate-200 dark:border-slate-700 rounded-2xl shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white truncate">
              {title}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>
          </div>
          <button
            type="button"
            aria-label="Close photo viewer"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6">
          {hasSeparateViews ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {renderPanel(photos.frontImageUrl, 'Front View', photos.frontCaption)}
              {renderPanel(photos.rearImageUrl, 'Rear View', photos.rearCaption)}
            </div>
          ) : (
            renderPanel(
              photos.rearImageUrl || photos.frontImageUrl,
              'Official Reference View',
              photos.rearCaption || photos.frontCaption
            )
          )}

          {photos.imageSourceUrl && isSafeHref(photos.imageSourceUrl) && (
            <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 text-xs">
              <span className="text-slate-500 dark:text-slate-400 truncate">
                Source: {photos.imageSourceTitle || photos.imageSourceUrl}
              </span>
              <a
                href={photos.imageSourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-semibold text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
              >
                <span>Open Original Image Source</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
