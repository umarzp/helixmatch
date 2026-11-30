import { useState } from 'react';
import { ExternalLink, ImageOff, Maximize2 } from 'lucide-react';
import type { AccessoryCategory, PhonePhotoSet } from '../types/compatibility';
import { isSafeHref } from '../utils/compatibilityUi';

interface PhonePhotoFrameProps {
  modelTitle: string;
  photos: PhonePhotoSet;
  prioritizeCategory: AccessoryCategory;
  onExpand: () => void;
  compact?: boolean;
}

export function PhonePhotoFrame({
  modelTitle,
  photos,
  prioritizeCategory,
  onExpand,
  compact = false,
}: PhonePhotoFrameProps) {
  const defaultAngle: 'front' | 'rear' =
    prioritizeCategory === 'BACK_CASE'
      ? photos.rearImageUrl
        ? 'rear'
        : 'front'
      : photos.frontImageUrl
        ? 'front'
        : 'rear';

  const [angle, setAngle] = useState<'front' | 'rear'>(defaultAngle);
  const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({});

  const activeUrl = angle === 'rear' ? photos.rearImageUrl : photos.frontImageUrl;
  const fallbackOtherUrl = angle === 'rear' ? photos.frontImageUrl : photos.rearImageUrl;
  const displayUrl =
    activeUrl && !failedUrls[activeUrl]
      ? activeUrl
      : fallbackOtherUrl && !failedUrls[fallbackOtherUrl]
        ? fallbackOtherUrl
        : null;

  const hasBothAngles =
    Boolean(photos.frontImageUrl) &&
    Boolean(photos.rearImageUrl) &&
    photos.frontImageUrl !== photos.rearImageUrl;

  const handleImgError = (url: string) => {
    setFailedUrls((prev) => ({ ...prev, [url]: true }));
  };

  return (
    <div className="flex flex-col gap-2">
      <div
        className={`relative w-full ${
          compact ? 'h-48' : 'h-60 sm:h-64'
        } rounded-xl bg-slate-50 dark:bg-[#0B1324] border border-slate-200 dark:border-slate-800 flex items-center justify-center p-3 overflow-hidden group`}
      >
        {displayUrl && isSafeHref(displayUrl) ? (
          <img
            src={displayUrl}
            alt={
              angle === 'rear'
                ? photos.rearCaption || `${modelTitle} rear reference photo`
                : photos.frontCaption || `${modelTitle} front reference photo`
            }
            referrerPolicy="no-referrer"
            loading="lazy"
            onError={() => handleImgError(displayUrl)}
            className="max-h-full max-w-full w-auto h-auto object-contain transition-transform duration-200 group-hover:scale-[1.02]"
          />
        ) : (
          <div className="flex flex-col items-center justify-center text-center px-4 gap-2 text-slate-500 dark:text-slate-400">
            <ImageOff className="w-7 h-7 text-slate-400 dark:text-slate-500" />
            <span className="text-xs font-medium">Reference image unavailable</span>
          </div>
        )}

        {displayUrl && (
          <button
            type="button"
            onClick={onExpand}
            title="Expand reference photo"
            className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg bg-white/90 dark:bg-slate-900/90 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-800 transition-colors cursor-pointer shadow-xs"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span className="sr-only sm:not-sr-only">Expand</span>
          </button>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 text-xs">
        {hasBothAngles ? (
          <div className="inline-flex items-center p-0.5 rounded-md bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setAngle('front')}
              className={`px-2 py-0.5 rounded text-xs font-medium transition-colors cursor-pointer ${
                angle === 'front'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Front
            </button>
            <button
              type="button"
              onClick={() => setAngle('rear')}
              className={`px-2 py-0.5 rounded text-xs font-medium transition-colors cursor-pointer ${
                angle === 'rear'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Rear
            </button>
          </div>
        ) : (
          <span className="text-slate-500 dark:text-slate-400 truncate">
            {displayUrl
              ? angle === 'rear'
                ? photos.rearCaption || 'Reference View'
                : photos.frontCaption || 'Reference View'
              : 'No verified image'}
          </span>
        )}

        {photos.imageSourceUrl && isSafeHref(photos.imageSourceUrl) && (
          <a
            href={photos.imageSourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0 font-medium"
          >
            <span>Image Source</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        )}
      </div>
    </div>
  );
}
