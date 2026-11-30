import { Activity, AlertCircle, CheckCircle2, ChevronDown, ChevronUp, RefreshCw, XCircle } from 'lucide-react';
import type { ApiDiagnosticsSnapshot, ServiceConnectionStatus } from '../types/compatibility';

interface ApiDiagnosticsPanelProps {
  diagnostics: ApiDiagnosticsSnapshot | null;
  isOpen: boolean;
  onToggleOpen: () => void;
  isTesting: boolean;
  onRunTest: () => void;
}

function statusBadge(status: ServiceConnectionStatus): {
  label: string;
  className: string;
  icon: React.ReactNode;
} {
  switch (status) {
    case 'connected':
      return {
        label: 'Connected',
        className:
          'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800',
        icon: <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />,
      };
    case 'degraded':
      return {
        label: 'Fallback Active',
        className:
          'text-orange-700 dark:text-orange-300 bg-orange-50 dark:bg-orange-950/40 border-orange-200 dark:border-orange-800',
        icon: <AlertCircle className="w-3.5 h-3.5 shrink-0" />,
      };
    case 'error':
      return {
        label: 'Error',
        className:
          'text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800',
        icon: <XCircle className="w-3.5 h-3.5 shrink-0" />,
      };
    case 'unconfigured':
      return {
        label: 'Key Missing',
        className:
          'text-orange-700 dark:text-orange-300 bg-orange-50 dark:bg-orange-950/40 border-orange-200 dark:border-orange-800',
        icon: <AlertCircle className="w-3.5 h-3.5 shrink-0" />,
      };
    default:
      return {
        label: 'Ready',
        className:
          'text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700',
        icon: <Activity className="w-3.5 h-3.5 shrink-0" />,
      };
  }
}

export function ApiDiagnosticsPanel({
  diagnostics,
  isOpen,
  onToggleOpen,
  isTesting,
  onRunTest,
}: ApiDiagnosticsPanelProps) {
  const geminiStatus = diagnostics ? statusBadge(diagnostics.gemini.status) : null;
  const serperStatus = diagnostics ? statusBadge(diagnostics.serper.status) : null;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 mt-4">
      <div className="bg-white dark:bg-[#111B2E] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <button
            type="button"
            onClick={onToggleOpen}
            className="inline-flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-200 hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer"
          >
            <Activity className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span>API Diagnostics</span>
            {diagnostics?.gemini.activeModel && (
              <span className="font-mono font-normal text-slate-500 dark:text-slate-400">
                · {diagnostics.gemini.activeModel}
              </span>
            )}
            {isOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>

          <div className="flex flex-wrap items-center gap-3">
            {geminiStatus && (
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-xs font-medium ${geminiStatus.className}`}
              >
                {geminiStatus.icon}
                <span>
                  Gemini: {geminiStatus.label}
                  {diagnostics?.gemini.httpStatus ? ` (${diagnostics.gemini.httpStatus})` : ''}
                </span>
              </span>
            )}
            {serperStatus && (
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-xs font-medium ${serperStatus.className}`}
              >
                {serperStatus.icon}
                <span>
                  Serper: {serperStatus.label}
                  {diagnostics?.serper.httpStatus ? ` (${diagnostics.serper.httpStatus})` : ''}
                </span>
              </span>
            )}
          </div>
        </div>

        {isOpen && (
          <div className="border-t border-slate-200 dark:border-slate-800 p-4 space-y-4 bg-slate-50/70 dark:bg-[#0B1324]/70 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-slate-600 dark:text-slate-300">
                Live diagnostics for Gemini Flash Lite (grounding disabled) and Serper Web/Image Search.
              </p>
              <button
                type="button"
                onClick={onRunTest}
                disabled={isTesting}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white transition-colors cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isTesting ? 'animate-spin' : ''}`} />
                <span>{isTesting ? 'Testing APIs...' : 'Run Connection Test'}</span>
              </button>
            </div>

            {diagnostics && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-3.5 rounded-xl bg-white dark:bg-[#111B2E] border border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900 dark:text-white">
                      Gemini Analysis Engine
                    </span>
                    {geminiStatus && (
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border font-medium ${geminiStatus.className}`}
                      >
                        {geminiStatus.icon}
                        <span>{geminiStatus.label}</span>
                      </span>
                    )}
                  </div>
                  <div className="space-y-1 text-slate-600 dark:text-slate-300">
                    <div>
                      Active Model:{' '}
                      <span className="font-mono font-semibold text-slate-900 dark:text-white">
                        {diagnostics.gemini.activeModel || 'Not resolved'}
                      </span>
                    </div>
                    {diagnostics.gemini.alternativeModel && (
                      <div>
                        Fallback Model:{' '}
                        <span className="font-mono">{diagnostics.gemini.alternativeModel}</span>
                      </div>
                    )}
                    <div>
                      HTTP Status:{' '}
                      <span className="font-mono">
                        {diagnostics.gemini.httpStatus ?? 'Not tested yet'}
                      </span>
                    </div>
                    <div>
                      Grounding Tools:{' '}
                      <span className="font-semibold">
                        {diagnostics.gemini.groundingDisabled ? 'Disabled (Serper-backed)' : 'Active'}
                      </span>
                    </div>
                    {diagnostics.gemini.availableModels.length > 0 && (
                      <div className="pt-1">
                        <span className="text-slate-500 dark:text-slate-400">
                          Models API Flash Identifiers:{' '}
                        </span>
                        <span className="font-mono text-[11px] break-all">
                          {diagnostics.gemini.availableModels.join(', ')}
                        </span>
                      </div>
                    )}
                    {diagnostics.gemini.sanitizedMessage && (
                      <div className="mt-1.5 p-2 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-red-800 dark:text-red-300">
                        {diagnostics.gemini.sanitizedMessage}
                      </div>
                    )}
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-white dark:bg-[#111B2E] border border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900 dark:text-white">
                      Serper Live Web &amp; Image Search
                    </span>
                    {serperStatus && (
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border font-medium ${serperStatus.className}`}
                      >
                        {serperStatus.icon}
                        <span>{serperStatus.label}</span>
                      </span>
                    )}
                  </div>
                  <div className="space-y-1 text-slate-600 dark:text-slate-300">
                    <div>
                      API Key Configured:{' '}
                      <span className="font-semibold">
                        {diagnostics.serper.configured ? 'Yes' : 'Missing'}
                      </span>
                    </div>
                    <div>
                      HTTP Status:{' '}
                      <span className="font-mono">
                        {diagnostics.serper.httpStatus ?? 'Not tested yet'}
                      </span>
                    </div>
                    <div>
                      Optional Google CSE:{' '}
                      <span>
                        {diagnostics.optionalGoogleCseConfigured ? 'Configured' : 'Not configured (Optional)'}
                      </span>
                    </div>
                    {diagnostics.serper.lastCheckedAt && (
                      <div>
                        Last Checked:{' '}
                        <span className="font-mono">
                          {new Date(diagnostics.serper.lastCheckedAt).toLocaleTimeString()}
                        </span>
                      </div>
                    )}
                    {diagnostics.serper.sanitizedMessage && (
                      <div className="mt-1.5 p-2 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-red-800 dark:text-red-300">
                        {diagnostics.serper.sanitizedMessage}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
