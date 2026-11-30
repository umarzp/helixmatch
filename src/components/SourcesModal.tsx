import { ExternalLink, Globe, X } from 'lucide-react';
import type { SourceReference } from '../types/compatibility';
import { isSafeHref } from '../utils/compatibilityUi';

interface SourcesModalProps {
  title: string;
  evidenceSummary?: string;
  sources: SourceReference[];
  queriesExecuted?: string[];
  limitations?: string[];
  researchTimestamp?: string;
  onClose: () => void;
}

export function SourcesModal({
  title,
  evidenceSummary,
  sources,
  queriesExecuted,
  limitations,
  researchTimestamp,
  onClose,
}: SourcesModalProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Supporting sources for ${title}`}
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[85vh] overflow-y-auto bg-white dark:bg-[#111B2E] border border-slate-200 dark:border-slate-700 rounded-2xl shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 bg-white/95 dark:bg-[#111B2E]/95 backdrop-blur-sm px-5 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white truncate">
              Supporting Evidence &amp; Sources
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">{title}</p>
          </div>
          <button
            type="button"
            aria-label="Close sources"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          {evidenceSummary && (
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B1324] border border-slate-200 dark:border-slate-800 text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
              {evidenceSummary}
            </div>
          )}

          <div>
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2.5">
              Grounded Web Sources ({sources.length})
            </h3>
            {sources.length > 0 ? (
              <ul className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                {sources.map(
                  (src, idx) =>
                    isSafeHref(src.url) && (
                      <li key={`${src.url}-${idx}`}>
                        <a
                          href={src.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50 dark:hover:bg-[#0B1324] transition-colors"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <Globe className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                            <div className="min-w-0">
                              <div className="text-sm font-medium text-slate-900 dark:text-white truncate">
                                {src.title}
                              </div>
                              <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                {src.domain}
                              </div>
                            </div>
                          </div>
                          <ExternalLink className="w-4 h-4 text-slate-400 shrink-0" />
                        </a>
                      </li>
                    )
                )}
              </ul>
            ) : (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No external source links were returned for this item.
              </p>
            )}
          </div>

          {queriesExecuted && queriesExecuted.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
                Search Query Patterns Used
              </h3>
              <ul className="space-y-1.5 text-xs font-mono text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-[#0B1324] p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
                {queriesExecuted.map((q, i) => (
                  <li key={i} className="break-words">
                    • {q}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {limitations && limitations.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
                Research Limitations &amp; Caveats
              </h3>
              <ul className="list-disc pl-5 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                {limitations.map((lim, i) => (
                  <li key={i}>{lim}</li>
                ))}
              </ul>
            </div>
          )}

          {researchTimestamp && (
            <div className="text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-200 dark:border-slate-800 font-mono">
              Research Timestamp: {new Date(researchTimestamp).toUTCString()}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
