import { Moon, Sun } from 'lucide-react';
import { STATUS_META } from '../utils/compatibilityUi';

interface InfoSectionsProps {
  isDark: boolean;
  onToggleTheme: () => void;
}

export function InfoSections({ isDark, onToggleTheme }: InfoSectionsProps) {
  const steps = [
    {
      num: '01.',
      title: 'Exact Variant Verification',
      body: 'Every smartphone name often hides multiple physical bodies across 4G vs 5G editions, release years, and regional SKUs. HelixMatch checks Indian and global variants first so you never match the wrong chassis.',
    },
    {
      num: '02.',
      title: 'Multi-Query Live Web Grounding',
      body: 'Gemini AI runs live Google Search queries across official manufacturer specs, Amazon, Flipkart, wholesale accessory catalogues, and cross-brand compatibility listings with zero hardcoded or simulated results.',
    },
    {
      num: '03.',
      title: 'Cutout & Material Precision',
      body: 'Back cases are evaluated across dimensions, camera islands, flash, buttons, fingerprint sensors, and TPU vs rigid shell tolerances. Screen guards are checked by flat/curved glass, notch/punch-hole, and border coverage.',
    },
  ];

  const statuses = [
    STATUS_META.VERIFIED_FIT,
    STATUS_META.SUPPLIER_CONFIRMED,
    STATUS_META.POSSIBLE_FIT,
    STATUS_META.NOT_COMPATIBLE,
    STATUS_META.INSUFFICIENT_EVIDENCE,
  ];

  return (
    <>
      <section
        id="how-it-works"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16 border-t border-slate-200 dark:border-slate-800"
      >
        <div className="max-w-2xl mb-10">
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            How HelixMatch Works
          </h2>
          <p className="text-slate-600 dark:text-slate-300 mt-2 text-sm sm:text-base leading-relaxed">
            Built for mobile phone retailers, accessory wholesalers, and everyday buyers who need evidence-backed cross-brand stock matching.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {steps.map((step) => (
            <div
              key={step.num}
              className="bg-white dark:bg-[#111B2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-6"
            >
              <div className="font-mono text-sm font-semibold text-blue-600 dark:text-blue-400 mb-2">
                {step.num}
              </div>
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white mb-2">
                {step.title}
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {step.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section
        id="about"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16 border-t border-slate-200 dark:border-slate-800"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              Evidence-First Classification
            </h2>
            <p className="text-slate-600 dark:text-slate-300 mt-3 text-sm sm:text-base leading-relaxed">
              HelixMatch never invents compatibility percentages or treats AI speculation as guaranteed fit. Every matched smartphone carries an explicit evidence tier and clickable source citations.
            </p>
            <p className="text-slate-600 dark:text-slate-300 mt-3 text-sm leading-relaxed">
              All research runs live per request across Indian-market and worldwide devices from Apple, Samsung, OPPO, Vivo, Realme, Redmi, Xiaomi, POCO, OnePlus, Motorola, Nothing, CMF, iQOO, Honor, Tecno, Infinix, Nokia, HMD, and Google Pixel.
            </p>
          </div>

          <div className="lg:col-span-7 bg-white dark:bg-[#111B2E] border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-200 dark:divide-slate-800">
            {statuses.map((st) => (
              <div key={st.label} className="p-4 flex flex-col sm:flex-row sm:items-center gap-3">
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-semibold whitespace-nowrap shrink-0 self-start sm:self-center ${st.badgeClass}`}
                >
                  <span className={`w-2 h-2 rounded-full ${st.dotClass}`} />
                  {st.label}
                </span>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                  {st.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1324]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <div>
            <span className="font-display font-bold text-slate-900 dark:text-white">
              HELIXMATCH
            </span>{' '}
            · One Search. Multiple Matches. Live research powered by Google Search grounding.
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 font-medium cursor-pointer"
          >
            {isDark ? <Sun className="w-3.5 h-3.5 text-orange-400" /> : <Moon className="w-3.5 h-3.5" />}
            <span>{isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}</span>
          </button>
        </div>
      </footer>
    </>
  );
}
