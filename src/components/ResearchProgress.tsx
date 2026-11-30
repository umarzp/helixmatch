import { CheckCircle2, Circle, Loader2 } from 'lucide-react';
import type { ResearchStageKey } from '../types/compatibility';

export interface StageState {
  key: ResearchStageKey;
  label: string;
  status: 'pending' | 'active' | 'completed';
  detail?: string;
}

export const INITIAL_STAGES: StageState[] = [
  { key: 'identifying', label: 'Identifying smartphone model', status: 'pending' },
  { key: 'searching_listings', label: 'Searching accessory listings', status: 'pending' },
  { key: 'finding_models', label: 'Finding compatible models', status: 'pending' },
  { key: 'comparing_specs', label: 'Comparing specifications', status: 'pending' },
  { key: 'checking_evidence', label: 'Checking supporting evidence', status: 'pending' },
  { key: 'retrieving_photos', label: 'Retrieving reference photos', status: 'pending' },
  { key: 'preparing_results', label: 'Preparing results', status: 'pending' },
];

interface ResearchProgressProps {
  stages: StageState[];
  targetLabel: string;
}

export function ResearchProgress({ stages, targetLabel }: ResearchProgressProps) {
  return (
    <section
      aria-live="polite"
      className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 mt-8"
    >
      <div className="bg-white dark:bg-[#111B2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Live Internet Research in Progress
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-0.5">
              Researching <span className="font-semibold">{targetLabel}</span> via live Serper web search and Gemini Flash Lite analysis.
            </p>
          </div>
          <Loader2 className="w-5 h-5 text-blue-600 dark:text-blue-400 animate-spin shrink-0" />
        </div>

        <ol className="mt-5 space-y-3">
          {stages.map((stage) => {
            const isActive = stage.status === 'active';
            const isCompleted = stage.status === 'completed';

            return (
              <li
                key={stage.key}
                className={`flex items-start gap-3 p-3 rounded-xl border transition-colors ${
                  isActive
                    ? 'bg-blue-50/70 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800'
                    : isCompleted
                      ? 'bg-slate-50/50 dark:bg-[#0B1324]/50 border-slate-200/80 dark:border-slate-800'
                      : 'border-transparent opacity-60'
                }`}
              >
                <div className="mt-0.5 shrink-0">
                  {isCompleted ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  ) : isActive ? (
                    <Loader2 className="w-4 h-4 text-blue-600 dark:text-blue-400 animate-spin" />
                  ) : (
                    <Circle className="w-4 h-4 text-slate-400 dark:text-slate-600" />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-sm font-medium ${
                        isActive
                          ? 'text-blue-900 dark:text-blue-200 font-semibold'
                          : isCompleted
                            ? 'text-slate-900 dark:text-slate-100'
                            : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {stage.label}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0">
                      {isCompleted ? 'Done' : isActive ? 'Running' : 'Queued'}
                    </span>
                  </div>
                  {stage.detail && (
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                      {stage.detail}
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
