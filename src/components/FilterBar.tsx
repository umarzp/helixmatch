import { LayoutGrid, List } from 'lucide-react';
import type { AccessoryCategory, CompatibilityStatus } from '../types/compatibility';

export type BrandScopeFilter = 'ALL' | 'SAME_BRAND' | 'DIFFERENT_BRANDS';
export type MarketFilter = 'ALL' | 'INDIA' | 'WORLDWIDE';
export type ViewMode = 'grid' | 'list';

interface FilterBarProps {
  accessoryCategory: AccessoryCategory;
  brandFilter: BrandScopeFilter;
  onBrandFilterChange: (v: BrandScopeFilter) => void;
  statusFilter: CompatibilityStatus | 'ALL';
  onStatusFilterChange: (v: CompatibilityStatus | 'ALL') => void;
  marketFilter: MarketFilter;
  onMarketFilterChange: (v: MarketFilter) => void;
  subtypeFilter: string;
  onSubtypeFilterChange: (v: string) => void;
  availableSubtypes: string[];
  viewMode: ViewMode;
  onViewModeChange: (v: ViewMode) => void;
  totalShown: number;
  totalCount: number;
}

export function FilterBar({
  brandFilter,
  onBrandFilterChange,
  statusFilter,
  onStatusFilterChange,
  marketFilter,
  onMarketFilterChange,
  subtypeFilter,
  onSubtypeFilterChange,
  availableSubtypes,
  viewMode,
  onViewModeChange,
  totalShown,
  totalCount,
}: FilterBarProps) {
  return (
    <div className="bg-white dark:bg-[#111B2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col gap-3.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0B1324] border border-slate-200/70 dark:border-slate-800">
          {(
            [
              { id: 'ALL', label: 'All Brands' },
              { id: 'SAME_BRAND', label: 'Same Brand' },
              { id: 'DIFFERENT_BRANDS', label: 'Different Brands' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onBrandFilterChange(item.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                brandFilter === item.id
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Showing {totalShown} of {totalCount}
          </span>

          <div className="inline-flex items-center p-1 rounded-lg bg-slate-100 dark:bg-[#0B1324] border border-slate-200/70 dark:border-slate-800">
            <button
              type="button"
              aria-label="Grid view"
              onClick={() => onViewModeChange('grid')}
              className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="List view"
              onClick={() => onViewModeChange('list')}
              className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800/80">
        <div>
          <label
            htmlFor="status-filter"
            className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1"
          >
            Compatibility Status
          </label>
          <select
            id="status-filter"
            value={statusFilter}
            onChange={(e) => onStatusFilterChange(e.target.value as CompatibilityStatus | 'ALL')}
            className="w-full h-9 px-3 rounded-lg text-xs font-medium bg-slate-50 dark:bg-[#0B1324] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
          >
            <option value="ALL">All Classifications</option>
            <option value="VERIFIED_FIT">Verified Fit (Green)</option>
            <option value="SUPPLIER_CONFIRMED">Supplier Confirmed (Blue)</option>
            <option value="POSSIBLE_FIT">Possible Fit (Orange)</option>
            <option value="NOT_COMPATIBLE">Not Compatible (Red)</option>
            <option value="INSUFFICIENT_EVIDENCE">Insufficient Evidence (Grey)</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="market-filter"
            className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1"
          >
            Market Region
          </label>
          <select
            id="market-filter"
            value={marketFilter}
            onChange={(e) => onMarketFilterChange(e.target.value as MarketFilter)}
            className="w-full h-9 px-3 rounded-lg text-xs font-medium bg-slate-50 dark:bg-[#0B1324] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
          >
            <option value="ALL">All Markets</option>
            <option value="INDIA">Indian-Market Models</option>
            <option value="WORLDWIDE">Worldwide Models</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="subtype-filter"
            className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1"
          >
            Accessory Subtype
          </label>
          <select
            id="subtype-filter"
            value={subtypeFilter}
            onChange={(e) => onSubtypeFilterChange(e.target.value)}
            className="w-full h-9 px-3 rounded-lg text-xs font-medium bg-slate-50 dark:bg-[#0B1324] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
          >
            <option value="ALL">All Subtypes</option>
            {availableSubtypes.map((sub) => (
              <option key={sub} value={sub}>
                {sub}
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
}
