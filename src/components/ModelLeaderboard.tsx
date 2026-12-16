import React, { useMemo, useState } from 'react';
import {
  GpuPreset,
  INTELLIGENCE_SCORE_SCALE,
  LocalAIModel,
  QuantKey,
  SizeTier,
} from '../types/models';
import { getCreatorInitials } from '../utils/vram';
import { ArchFilter, EnrichedModel, FitFilter } from './BenchmarkCharts';
import { CompatibilityBadge } from './CompatibilityBadge';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CheckCircle2,
  ChevronRight,
  Filter,
  MessageSquarePlus,
  RotateCcw,
  Search,
  Sparkles,
  Check,
  X,
  Zap,
} from 'lucide-react';

interface ModelLeaderboardProps {
  items: EnrichedModel[];
  selectedGpu: GpuPreset;
  selectedQuant: QuantKey;
  contextK: number;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  onSelectModel: (model: LocalAIModel) => void;
  onRequestMissingModel: (suggestedName?: string) => void;
  selectedCompareIds?: string[];
  onToggleCompare?: (modelId: string) => void;
  fitFilter?: FitFilter;
  onChangeFitFilter?: (filter: FitFilter) => void;
  archFilter?: ArchFilter;
  onChangeArchFilter?: (filter: ArchFilter) => void;
  tierFilter?: 'all' | SizeTier;
  onChangeTierFilter?: (tier: 'all' | SizeTier) => void;
}

type SortField = 'coding' | 'intelligence' | 'vram' | 'params' | 'context' | 'speed';
type SortDir = 'asc' | 'desc';

export const ModelLeaderboard: React.FC<ModelLeaderboardProps> = ({
  items,
  selectedGpu,
  selectedQuant,
  contextK,
  searchInputRef,
  onSelectModel,
  onRequestMissingModel,
  selectedCompareIds = [],
  onToggleCompare,
  fitFilter: controlledFitFilter,
  onChangeFitFilter,
  archFilter: controlledArchFilter,
  onChangeArchFilter,
  tierFilter = 'all',
  onChangeTierFilter,
}) => {
  const [query, setQuery] = useState('');
  const [internalFitFilter, setInternalFitFilter] = useState<FitFilter>('runnable-only');
  const [internalArchFilter, setInternalArchFilter] = useState<ArchFilter>('all');
  const [permissiveOnly, setPermissiveOnly] = useState(false);
  const [sortField, setSortField] = useState<SortField>('coding');
  const [sortDir, setSortDir] = useState<SortDir>('desc');

  const archFilter = controlledArchFilter ?? internalArchFilter;
  const setArchFilter = (next: ArchFilter) => {
    setInternalArchFilter(next);
    onChangeArchFilter?.(next);
  };

  const hasAnyRunnableInItems = useMemo(
    () => items.some((i) => i.vram.isRunnable),
    [items]
  );

  const rawFitFilter = controlledFitFilter ?? internalFitFilter;
  const effectiveFitFilter: FitFilter =
    rawFitFilter === 'runnable-only' && !hasAnyRunnableInItems ? 'all' : rawFitFilter;

  const setFitFilter = (next: FitFilter) => {
    setInternalFitFilter(next);
    onChangeFitFilter?.(next);
  };

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortField(field);
      setSortDir(field === 'vram' ? 'asc' : 'desc');
    }
  };

  const matchesFitFilter = (vram: EnrichedModel['vram'], filter: FitFilter) => {
    if (filter === 'runnable-only') return vram.isRunnable;
    if (filter === 'with-offload') return vram.isRunnable || vram.fitStatus === 'offload';
    return true;
  };

  const matchesNonFitFilters = (model: LocalAIModel, q: string) => {
    if (archFilter !== 'all' && model.architecture !== archFilter) return false;
    if (permissiveOnly && !model.licensePermissive) return false;
    if (q) {
      const hay = `${model.name} ${model.creator} ${model.license} ${model.architecture} ${model.recommendedQuant} ${model.notes ?? ''}`
        .toLowerCase()
        .replace(/-/g, ' ');
      const tokens = q.replace(/-/g, ' ').split(/\s+/).filter(Boolean);
      if (!tokens.every((tok) => hay.includes(tok))) return false;
    }
    return true;
  };

  const hiddenByGpuSearchCount = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || effectiveFitFilter === 'all') return 0;
    return items.filter(
      ({ model, vram }) => !matchesFitFilter(vram, effectiveFitFilter) && matchesNonFitFilters(model, q)
    ).length;
  }, [items, query, effectiveFitFilter, archFilter, permissiveOnly]);

  const filteredAndSorted = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items
      .filter(({ model, vram }) => {
        if (!matchesFitFilter(vram, effectiveFitFilter)) return false;
        return matchesNonFitFilters(model, q);
      })
      .sort((a, b) => {
        let cmp = 0;
        switch (sortField) {
          case 'coding':
            cmp = a.model.codingScore - b.model.codingScore;
            break;
          case 'intelligence':
            cmp = a.model.intelligenceScore - b.model.intelligenceScore;
            break;
          case 'vram':
            cmp = a.vram.totalVramGb - b.vram.totalVramGb;
            break;
          case 'params':
            cmp = a.model.totalParamsB - b.model.totalParamsB;
            break;
          case 'context':
            cmp = a.model.contextWindowK - b.model.contextWindowK;
            break;
          case 'speed':
            cmp = (a.vram.estTokensPerSec ?? -1) - (b.vram.estTokensPerSec ?? -1);
            break;
        }
        return sortDir === 'desc' ? -cmp : cmp;
      });
  }, [items, query, effectiveFitFilter, archFilter, permissiveOnly, sortField, sortDir]);

  const hasActiveFilters =
    query.trim().length > 0 ||
    rawFitFilter !== 'runnable-only' ||
    archFilter !== 'all' ||
    permissiveOnly;

  const resetFilters = () => {
    setQuery('');
    setFitFilter('runnable-only');
    setArchFilter('all');
    setPermissiveOnly(false);
  };

  const getAriaSort = (field: SortField): 'ascending' | 'descending' | 'none' => {
    if (sortField !== field) return 'none';
    return sortDir === 'asc' ? 'ascending' : 'descending';
  };

  const SortIcon = ({ field }: { field: SortField }) => {
    if (sortField !== field) return <ArrowUpDown className="h-3 w-3 opacity-45" />;
    return sortDir === 'desc' ? (
      <ArrowDown className="h-3 w-3 text-teal-600 dark:text-teal-400" />
    ) : (
      <ArrowUp className="h-3 w-3 text-teal-600 dark:text-teal-400" />
    );
  };

  return (
    <section id="models" className="scroll-mt-20 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-950 sm:text-3xl dark:text-white">
            Local Model Matrix &amp; VRAM Sizer
          </h2>
          <p className="mt-1 max-w-2xl text-xs text-slate-600 sm:text-sm dark:text-slate-400">
            Sorted by capability with live memory gauges simulated at{' '}
            <span className="font-mono-num font-semibold text-slate-800 dark:text-slate-200">
              {selectedQuant.toUpperCase()}
            </span>{' '}
            ({contextK}K context) for{' '}
            <span className="font-mono-num font-semibold text-teal-700 dark:text-teal-400">
              {selectedGpu.name}
            </span>
            .
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onRequestMissingModel(query)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-teal-500/30 bg-teal-500/10 px-3 py-1.5 text-xs font-semibold text-teal-800 transition hover:bg-teal-500/20 dark:text-teal-300"
          >
            <MessageSquarePlus className="h-3.5 w-3.5" />
            Missing a model?
          </button>
          <div className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-mono-num text-xs text-slate-600 dark:border-slate-800 dark:bg-[#11151f] dark:text-slate-400">
            Showing <strong className="text-slate-950 dark:text-white">{filteredAndSorted.length}</strong> / {items.length}
          </div>
        </div>
      </div>

      {/* Filter Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white/70 p-2.5 backdrop-blur-sm dark:border-slate-800/80 dark:bg-[#11151f]/70">
        <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-500 dark:text-slate-400" />
          <input
            ref={searchInputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search models by name, creator, license, or architecture"
            placeholder="Search model, creator, license..."
            className="h-8.5 w-full rounded-lg border border-slate-200/80 bg-slate-50/50 pr-8 pl-8.5 text-xs text-slate-900 placeholder:text-slate-500 transition-colors focus:border-teal-500 focus:bg-white focus:outline-none dark:border-slate-800/80 dark:bg-slate-900/50 dark:text-white dark:placeholder:text-slate-400"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search query"
              className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-slate-500 hover:bg-slate-200/70 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Unified 3-state Hardware Fit Filter */}
          <div className="inline-flex h-8.5 items-center rounded-lg border border-slate-200/80 bg-slate-50/50 p-0.5 text-xs dark:border-slate-800/80 dark:bg-slate-900/50">
            <button
              type="button"
              aria-pressed={effectiveFitFilter === 'runnable-only'}
              onClick={() => setFitFilter('runnable-only')}
              disabled={!hasAnyRunnableInItems}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-all disabled:cursor-not-allowed disabled:opacity-45 ${
                effectiveFitFilter === 'runnable-only'
                  ? 'bg-teal-700 font-semibold text-white shadow-2xs dark:bg-teal-500 dark:text-slate-950'
                  : 'text-slate-700 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              <CheckCircle2 className="h-3 w-3" />
              Fits {selectedGpu.shortLabel}
            </button>
            <button
              type="button"
              aria-pressed={effectiveFitFilter === 'with-offload'}
              onClick={() => setFitFilter('with-offload')}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-all ${
                effectiveFitFilter === 'with-offload'
                  ? 'bg-slate-950 font-semibold text-white shadow-2xs dark:bg-white dark:text-slate-950'
                  : 'text-slate-700 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              + Offload
            </button>
            <button
              type="button"
              aria-pressed={effectiveFitFilter === 'all'}
              onClick={() => setFitFilter('all')}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-all ${
                effectiveFitFilter === 'all'
                  ? 'bg-slate-950 font-semibold text-white shadow-2xs dark:bg-white dark:text-slate-950'
                  : 'text-slate-700 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              All
            </button>
          </div>

          <div className="inline-flex h-8.5 items-center rounded-lg border border-slate-200/80 bg-slate-50/50 p-0.5 text-xs dark:border-slate-800/80 dark:bg-slate-900/50">
            {(['all', 'Dense', 'MoE'] as ArchFilter[]).map((arch) => (
              <button
                key={arch}
                type="button"
                aria-pressed={archFilter === arch}
                onClick={() => setArchFilter(arch)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-all ${
                  archFilter === arch
                    ? 'bg-slate-950 font-semibold text-white shadow-2xs dark:bg-white dark:text-slate-950'
                    : 'text-slate-700 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                {arch === 'all' ? 'All' : arch}
              </button>
            ))}
          </div>

          {onChangeTierFilter && (
            <select
              aria-label="Filter by parameter weight tier"
              value={tierFilter}
              onChange={(e) => onChangeTierFilter(e.target.value as 'all' | SizeTier)}
              className="h-8.5 rounded-lg border border-slate-200/80 bg-slate-50/50 px-2 text-xs font-medium text-slate-700 focus:border-teal-600 focus:outline-none dark:border-slate-800/80 dark:bg-slate-900/50 dark:text-slate-300"
            >
              <option value="all">All weights</option>
              <option value="tiny">Edge (≤4B)</option>
              <option value="small">Desktop (&gt;4B–40B)</option>
              <option value="medium">Workstation (&gt;40B–150B)</option>
              <option value="large">Cluster (150B+)</option>
            </select>
          )}

          <button
            type="button"
            aria-pressed={permissiveOnly}
            onClick={() => setPermissiveOnly((v) => !v)}
            className={`inline-flex h-8.5 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-all duration-150 ${
              permissiveOnly
                ? 'border-slate-950 bg-slate-950 font-semibold text-white shadow-2xs dark:border-white dark:bg-white dark:text-slate-950'
                : 'border-slate-200/80 bg-slate-50/50 text-slate-700 hover:border-slate-300 hover:bg-white dark:border-slate-800/80 dark:bg-slate-900/50 dark:text-slate-300 dark:hover:border-slate-700 dark:hover:bg-slate-800'
            }`}
          >
            <Filter className="h-3 w-3" />
            Apache / MIT
          </button>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex h-8.5 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 transition hover:border-slate-400 hover:text-slate-950 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:text-white"
              title="Reset search and filters"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* Inline hint when search matches models hidden by the GPU VRAM filter */}
      {hiddenByGpuSearchCount > 0 && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/[0.08] px-3.5 py-2 text-xs text-amber-950 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
        >
          <span>
            <strong>{hiddenByGpuSearchCount}</strong> more matching{' '}
            {hiddenByGpuSearchCount === 1 ? 'model exceeds' : 'models exceed'}{' '}
            <strong>{selectedGpu.shortLabel}</strong> ({selectedGpu.vramGb} GB).
          </span>
          <button
            type="button"
            onClick={() => setFitFilter('all')}
            className="rounded-lg bg-amber-900 px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-amber-950 dark:bg-amber-400 dark:text-slate-950 dark:hover:bg-amber-300"
          >
            Show all matching
          </button>
        </div>
      )}

      {/* Mobile horizontal scroll affordance */}
      <div className="flex items-center justify-between text-[11px] text-slate-600 md:hidden dark:text-slate-400">
        <span>Tap any model name for full specs &amp; CLI</span>
        <span className="font-mono-num">Scroll → for VRAM &amp; Speed</span>
      </div>

      {/* Clean Modern Data Table */}
      <div className="relative overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-2xs dark:border-slate-800/80 dark:bg-[#11151f]">
        <div className="overflow-x-auto locai-scrollbar">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200/70 bg-slate-50/50 text-[11px] font-semibold tracking-wider text-slate-600 uppercase dark:border-slate-800/70 dark:bg-[#0c0f16] dark:text-slate-400">
                {onToggleCompare && <th className="w-10 px-3 py-3 text-center" aria-label="Compare Checkbox">Cmp</th>}
                <th className="min-w-[240px] px-4 py-3">Model</th>
                <th className="min-w-[125px] px-3 py-3" aria-sort={getAriaSort('params')}>
                  <button
                    type="button"
                    onClick={() => handleSort('params')}
                    className="inline-flex items-center gap-1 uppercase hover:text-slate-950 dark:hover:text-white"
                  >
                    Architecture <SortIcon field="params" />
                  </button>
                </th>
                <th className="min-w-[145px] px-3 py-3" aria-sort={getAriaSort('coding')}>
                  <button
                    type="button"
                    onClick={() => handleSort('coding')}
                    className="inline-flex items-center gap-1 uppercase hover:text-slate-950 dark:hover:text-white"
                  >
                    Coding Score <SortIcon field="coding" />
                  </button>
                </th>
                <th className="min-w-[135px] px-3 py-3" aria-sort={getAriaSort('intelligence')}>
                  <button
                    type="button"
                    onClick={() => handleSort('intelligence')}
                    className="inline-flex items-center gap-1 uppercase hover:text-slate-950 dark:hover:text-white"
                  >
                    Intelligence <SortIcon field="intelligence" />
                  </button>
                </th>
                <th className="min-w-[235px] px-4 py-3" aria-sort={getAriaSort('vram')}>
                  <button
                    type="button"
                    onClick={() => handleSort('vram')}
                    className="inline-flex items-center gap-1 uppercase hover:text-slate-950 dark:hover:text-white"
                  >
                    VRAM Footprint <SortIcon field="vram" />
                  </button>
                </th>
                <th className="min-w-[100px] px-3 py-3" aria-sort={getAriaSort('speed')}>
                  <button
                    type="button"
                    onClick={() => handleSort('speed')}
                    className="inline-flex items-center gap-1 uppercase hover:text-slate-950 dark:hover:text-white"
                    title="Sort by estimated decode speed (tokens/sec)"
                  >
                    Est. Speed <SortIcon field="speed" />
                  </button>
                </th>
                <th className="min-w-[130px] px-3 py-3" aria-sort={getAriaSort('context')}>
                  <button
                    type="button"
                    onClick={() => handleSort('context')}
                    className="inline-flex items-center gap-1 uppercase hover:text-slate-950 dark:hover:text-white"
                  >
                    Context / Tag <SortIcon field="context" />
                  </button>
                </th>
                <th className="w-12 px-4 py-3 text-right" aria-label="Inspect" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {filteredAndSorted.length === 0 ? (
                <tr>
                  <td colSpan={onToggleCompare ? 9 : 8} className="px-6 py-14 text-center text-sm text-slate-600 dark:text-slate-400">
                    <div>
                      No models match your active search or hardware filters.
                    </div>
                    <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                      {hasActiveFilters && (
                        <button
                          type="button"
                          onClick={resetFilters}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Reset Active Filters
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onRequestMissingModel(query)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white shadow-2xs transition hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950"
                      >
                        <MessageSquarePlus className="h-3.5 w-3.5" />
                        {query.trim()
                          ? `Request "${query.trim()}" via Feedback Form`
                          : 'Suggest a Missing Model'}
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredAndSorted.map(({ model, vram }) => {
                  const totalSlots = 12;
                  const usedRatio = vram.totalVramGb / selectedGpu.vramGb;
                  const filledSlots = Math.min(totalSlots, Math.max(1, Math.round(usedRatio * totalSlots)));
                  const isCompared = selectedCompareIds.includes(model.id);

                  const slotColor =
                    vram.fitStatus === 'comfortable'
                      ? 'bg-teal-500 dark:bg-teal-400'
                      : vram.fitStatus === 'tight'
                      ? 'bg-amber-500 dark:bg-amber-400'
                      : vram.fitStatus === 'offload'
                      ? 'bg-indigo-500 dark:bg-indigo-400'
                      : 'bg-rose-500/85';

                  return (
                    <tr
                      key={model.id}
                      onClick={() => onSelectModel(model)}
                      className={`group cursor-pointer transition-colors ${
                        isCompared
                          ? 'bg-teal-500/[0.04] dark:bg-teal-500/[0.06]'
                          : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/35'
                      }`}
                    >
                      {/* Compare Checkbox */}
                      {onToggleCompare && (
                        <td
                          className="px-2 py-2 text-center"
                          onClick={(e) => {
                            e.stopPropagation();
                          }}
                        >
                          <button
                            type="button"
                            aria-pressed={isCompared}
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleCompare(model.id);
                            }}
                            className="mx-auto flex h-9 w-9 items-center justify-center rounded-lg transition hover:bg-slate-100 sm:h-7 sm:w-7 dark:hover:bg-slate-800"
                            aria-label={`Toggle comparison for ${model.name}`}
                          >
                            <span
                              className={`flex h-4.5 w-4.5 items-center justify-center rounded border transition ${
                                isCompared
                                  ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                                  : 'border-slate-400 bg-white hover:border-slate-600 dark:border-slate-600 dark:bg-slate-800'
                              }`}
                            >
                              {isCompared && <Check className="h-3 w-3 stroke-[3]" />}
                            </span>
                          </button>
                        </td>
                      )}

                      {/* 1. Creator Monogram + Model Name */}
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-display text-[11px] font-bold text-white shadow-2xs ring-1 ring-black/5 dark:ring-white/10"
                            style={{ backgroundColor: model.creatorColor }}
                          >
                            {getCreatorInitials(model.creator)}
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onSelectModel(model);
                                }}
                                className="text-left font-display text-sm font-bold text-slate-950 transition-colors hover:text-teal-700 group-hover:text-teal-700 dark:text-white dark:hover:text-teal-400 dark:group-hover:text-teal-400"
                              >
                                {model.name}
                              </button>
                              {model.reasoning && (
                                <span
                                  className="inline-flex items-center gap-0.5 rounded border border-cyan-500/20 bg-cyan-500/10 px-1.5 py-0.5 text-[11px] font-semibold text-cyan-800 dark:text-cyan-300"
                                  title="Supports extended reasoning / thinking chains"
                                >
                                  <Sparkles className="h-2.5 w-2.5" />
                                  Think
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-400">
                              <span>{model.creator}</span>
                              <span>•</span>
                              <span>{model.license}</span>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* 2. Params & Architecture */}
                      <td className="px-3 py-3.5">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono-num text-xs font-bold text-slate-900 dark:text-slate-100">
                            {model.totalParamsB >= 1000
                              ? `${(model.totalParamsB / 1000).toFixed(1)}T`
                              : `${model.totalParamsB}B`}
                          </span>
                          <span
                            className={`rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${
                              model.architecture === 'MoE'
                                ? 'bg-indigo-500/10 text-indigo-800 dark:text-indigo-300'
                                : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                            }`}
                          >
                            {model.architecture}
                          </span>
                        </div>
                        <div className="mt-0.5 font-mono-num text-[11px] text-slate-600 dark:text-slate-400">
                          {model.architecture === 'MoE'
                            ? `${model.activeParamsB}B active`
                            : 'Dense weights'}
                        </div>
                      </td>

                      {/* 3. Coding Score */}
                      <td className="px-3 py-3.5">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-mono-num text-sm font-bold text-teal-800 dark:text-cyan-300">
                            {model.codingScore}
                            <span className="text-[11px] font-normal text-slate-600 dark:text-slate-400">/100</span>
                          </span>
                          {model.codingBreakdown?.liveCodeBench && (
                            <abbr
                              title="LiveCodeBench score"
                              className="font-mono-num text-[11px] text-slate-600 no-underline dark:text-slate-400"
                            >
                              LCB {model.codingBreakdown.liveCodeBench}
                            </abbr>
                          )}
                        </div>
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          <div
                            className="h-full rounded-full bg-teal-700 dark:bg-teal-400"
                            style={{ width: `${Math.min(100, model.codingScore)}%` }}
                          />
                        </div>
                      </td>

                      {/* 4. Intelligence Score */}
                      <td className="px-3 py-3.5">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-mono-num text-sm font-bold text-slate-950 dark:text-white">
                            {model.intelligenceScore}
                          </span>
                          <abbr
                            title="Artificial Analysis Intelligence Index v5 (Frontier ceiling: 65)"
                            className="text-[11px] text-slate-600 no-underline dark:text-slate-400"
                          >
                            /{INTELLIGENCE_SCORE_SCALE}
                          </abbr>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          <div
                            className="h-full rounded-full bg-slate-700 dark:bg-slate-300"
                            style={{
                              width: `${Math.min(
                                100,
                                (model.intelligenceScore / INTELLIGENCE_SCORE_SCALE) * 100
                              )}%`,
                            }}
                          />
                        </div>
                      </td>

                      {/* 5. VRAM Footprint & Standardized Compatibility Badge */}
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono-num text-xs font-bold text-slate-950 dark:text-white">
                            {vram.totalVramGb} GB{' '}
                            <span className="font-normal text-slate-500 dark:text-slate-400">/ {selectedGpu.vramGb}G</span>
                          </span>
                          <CompatibilityBadge
                            status={vram.fitStatus}
                            label={vram.fitLabel}
                            size="xs"
                            tooltipText={vram.incompatibilityReason || undefined}
                          />
                        </div>

                        {/* 12-Cell Silicon Memory Bank Bar */}
                        <div className="mt-1.5 grid grid-cols-12 gap-0.5" aria-hidden="true">
                          {Array.from({ length: totalSlots }).map((_, idx) => {
                            const active = idx < filledSlots;
                            return (
                              <span
                                key={idx}
                                className={`h-1.5 rounded-[1px] transition-colors ${
                                  active ? slotColor : 'bg-slate-100 dark:bg-slate-800'
                                }`}
                              />
                            );
                          })}
                        </div>

                        <div className="mt-1 flex items-center justify-between font-mono-num text-[11px] text-slate-600 dark:text-slate-400">
                          <span>
                            {vram.weightsGb}G wt + {vram.kvCacheGb}G kv
                          </span>
                          {vram.headroomGb >= 0 ? (
                            <span className="font-medium text-teal-800 dark:text-teal-400">
                              +{vram.headroomGb}G free
                            </span>
                          ) : (
                            <span className="font-medium text-rose-700 dark:text-rose-400">
                              Min {vram.minTierLabel}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* 5b. Dedicated Est. Speed column (F11) */}
                      <td className="px-3 py-3.5">
                        {vram.estTokensPerSec ? (
                          <span className="inline-flex items-center gap-1 font-mono-num text-xs font-semibold text-slate-800 dark:text-slate-200">
                            <Zap className="h-3 w-3 text-amber-600 dark:text-amber-400" />
                            ~{vram.estTokensPerSec} t/s
                          </span>
                        ) : (
                          <span className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
                            —
                          </span>
                        )}
                      </td>

                      {/* 6. Context & Quant Tag */}
                      <td className="px-3 py-3.5">
                        <div className="font-mono-num text-xs font-semibold text-slate-800 dark:text-slate-200">
                          {model.contextWindowK >= 1000
                            ? `${(model.contextWindowK / 1000).toFixed(0)}M max`
                            : `${model.contextWindowK}K max`}
                        </div>
                        <div className="mt-0.5 truncate font-mono-num text-[11px] text-teal-800 dark:text-cyan-400">
                          {model.recommendedQuant}
                        </div>
                      </td>

                      {/* 7. Chevron Action */}
                      <td className="px-4 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectModel(model);
                          }}
                          aria-label={`Inspect ${model.name} details`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition group-hover:border-teal-700 group-hover:bg-teal-700 group-hover:text-white dark:border-slate-800 dark:text-slate-400 dark:group-hover:border-teal-400 dark:group-hover:bg-teal-400 dark:group-hover:text-slate-950"
                        >
                          <ChevronRight className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};
