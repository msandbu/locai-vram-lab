import React, { useEffect, useMemo, useRef, useState } from 'react';
import modelsRaw from './data/models.json';
import gpusRaw from './data/gpus.json';
import bandwidthRaw from './data/bandwidth.json';
import quantRaw from './data/quantization.json';
import siteConfigRaw from './data/siteConfig.json';
import {
  FaqItem,
  GpuPreset,
  LocalAIModel,
  QuantFormatInfo,
  QuantKey,
  QuantLevelInfo,
  SiliconBandwidthEntry,
  SizeTier,
} from './types/models';
import { estimateModelVram } from './utils/vram';
import { Navbar } from './components/Navbar';
import { HardwareBar } from './components/HardwareBar';
import { ArchFilter, BenchmarkCharts, EnrichedModel, FitFilter } from './components/BenchmarkCharts';
import { ModelLeaderboard } from './components/ModelLeaderboard';
import { BandwidthLeaderboard } from './components/BandwidthLeaderboard';
import { GuidePage } from './components/GuidePage';
import { HostingToolsPage } from './components/HostingToolsPage';
import { ModelDetailModal } from './components/ModelDetailModal';
import { FeedbackModal } from './components/FeedbackModal';
import { ModelCompareModal, ComparedModelItem } from './components/ModelCompareModal';
import hostingToolsRaw from './data/hostingTools.json';
import { HostingTool } from './types/hosting';
import { Layers, ArrowRight, X, Trash2 } from 'lucide-react';

const MODELS = modelsRaw as LocalAIModel[];
const GPUS = gpusRaw as GpuPreset[];
const BANDWIDTH_ENTRIES = bandwidthRaw as SiliconBandwidthEntry[];
const QUANT_LEVELS = quantRaw.levels as QuantLevelInfo[];
const QUANT_FORMATS = quantRaw.formats as QuantFormatInfo[];
const FAQS = quantRaw.faqs as FaqItem[];
const HOSTING_TOOLS = hostingToolsRaw as HostingTool[];

type TierFilter = 'all' | SizeTier;
type ActivePage = 'workbench' | 'guide' | 'hosting';

const TIER_TABS: { key: TierFilter; label: string; hint: string }[] = [
  { key: 'all', label: 'All Weights', hint: 'Full catalog' },
  { key: 'tiny', label: 'Edge (≤4B)', hint: 'Laptops & iGPUs' },
  { key: 'small', label: 'Desktop (>4B–40B)', hint: '8GB–32GB GPUs' },
  { key: 'medium', label: 'Workstation (>40B–150B)', hint: '48GB–128GB rigs' },
  { key: 'large', label: 'Cluster / Ultra (150B+)', hint: '256GB+ MoEs' },
];

const getInitialPage = (): ActivePage => {
  if (typeof window === 'undefined') return 'workbench';
  const hash = window.location.hash.toLowerCase();
  if (
    hash.startsWith('#/hosting') ||
    hash.startsWith('#hosting') ||
    hash.startsWith('#/tools') ||
    hash.startsWith('#tools')
  ) {
    return 'hosting';
  }
  if (
    hash.startsWith('#/guide') ||
    hash.startsWith('#guide') ||
    hash.startsWith('#faq') ||
    hash.startsWith('#quant-guide')
  ) {
    return 'guide';
  }
  return 'workbench';
};

const STORAGE_KEY = 'locai-rig-v1';

interface SavedRigState {
  gpuId?: string;
  quant?: QuantKey;
  contextK?: number;
  kv8?: boolean;
  tier?: TierFilter;
  fit?: FitFilter;
  arch?: ArchFilter;
  cmp?: string[];
}

function readInitialRigState(): SavedRigState {
  if (typeof window === 'undefined') return {};
  try {
    const params = new URLSearchParams(window.location.search);
    const hasUrl =
      params.has('gpu') ||
      params.has('q') ||
      params.has('ctx') ||
      params.has('kv8') ||
      params.has('tier') ||
      params.has('fit') ||
      params.has('arch') ||
      params.has('cmp');
    if (hasUrl) {
      const qParam = params.get('q') as QuantKey | null;
      const tierParam = params.get('tier') as TierFilter | null;
      const fitParam = params.get('fit') as FitFilter | null;
      const archParam = params.get('arch') as ArchFilter | null;
      const ctxNum = Number(params.get('ctx'));
      return {
        gpuId: params.get('gpu') ?? undefined,
        quant:
          qParam && ['q2', 'q3', 'q4', 'q6', 'q8', 'bf16'].includes(qParam)
            ? qParam
            : undefined,
        contextK: [8, 32, 64, 128].includes(ctxNum) ? ctxNum : undefined,
        kv8: params.get('kv8') === '1',
        tier:
          tierParam && ['all', 'tiny', 'small', 'medium', 'large'].includes(tierParam)
            ? tierParam
            : undefined,
        fit:
          fitParam && ['runnable-only', 'with-offload', 'all'].includes(fitParam)
            ? fitParam
            : undefined,
        arch:
          archParam && ['all', 'Dense', 'MoE'].includes(archParam) ? archParam : undefined,
        cmp: params.get('cmp')
          ? params
              .get('cmp')!
              .split(',')
              .filter((id) => MODELS.some((m) => m.id === id))
              .slice(0, 4)
          : undefined,
      };
    }
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as SavedRigState;
  } catch {
    // Ignore malformed storage or URL params
  }
  return {};
}

export const App: React.FC = () => {
  const initialRig = useMemo(() => readInitialRigState(), []);
  const [currentPage, setCurrentPage] = useState<ActivePage>(getInitialPage);
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('locai-theme') === 'dark';
    }
    return false;
  });

  const [tierFilter, setTierFilter] = useState<TierFilter>(initialRig.tier ?? 'all');
  const [fitFilter, setFitFilter] = useState<FitFilter>(initialRig.fit ?? 'runnable-only');
  const [archFilter, setArchFilter] = useState<ArchFilter>(initialRig.arch ?? 'all');
  const [selectedGpu, setSelectedGpu] = useState<GpuPreset>(
    () =>
      GPUS.find((g) => g.id === initialRig.gpuId) ??
      GPUS.find((g) => g.vramGb === 24) ??
      GPUS[0]
  );
  const [selectedQuant, setSelectedQuant] = useState<QuantKey>(initialRig.quant ?? 'q4');
  const [contextK, setContextK] = useState<number>(initialRig.contextK ?? 32);
  const [kvQuantQ8, setKvQuantQ8] = useState<boolean>(initialRig.kv8 ?? false);
  const [inspectedModel, setInspectedModel] = useState<LocalAIModel | null>(null);
  const [feedbackOpen, setFeedbackOpen] = useState<boolean>(false);
  const [suggestedModelName, setSuggestedModelName] = useState<string>('');

  // Multi-model side-by-side comparison state
  const [selectedCompareIds, setSelectedCompareIds] = useState<string[]>(
    () => initialRig.cmp ?? []
  );
  const [compareNotice, setCompareNotice] = useState<string | null>(null);
  const [lastEviction, setLastEviction] = useState<{
    evictedId: string;
    addedId: string;
  } | null>(null);
  const [compareModalOpen, setCompareModalOpen] = useState<boolean>(false);
  const [showStickyRig, setShowStickyRig] = useState<boolean>(false);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const hardwareDeckRef = useRef<HTMLDivElement | null>(null);
  const compareNoticeTimerRef = useRef<number | null>(null);

  const openFeedbackModal = (prefillName = '') => {
    setSuggestedModelName(prefillName);
    setFeedbackOpen(true);
  };

  const toggleCompare = (modelId: string) => {
    setSelectedCompareIds((prev) => {
      if (prev.includes(modelId)) {
        setCompareNotice(null);
        setLastEviction(null);
        return prev.filter((id) => id !== modelId);
      }
      if (prev.length >= 4) {
        const evictedId = prev[0];
        const replaced = MODELS.find((m) => m.id === evictedId)?.name ?? evictedId;
        setCompareNotice(`Max 4 models — replaced ${replaced}`);
        setLastEviction({ evictedId, addedId: modelId });
        if (compareNoticeTimerRef.current) window.clearTimeout(compareNoticeTimerRef.current);
        compareNoticeTimerRef.current = window.setTimeout(() => {
          setCompareNotice(null);
          setLastEviction(null);
        }, 6000);
        return [...prev.slice(1), modelId];
      }
      setCompareNotice(null);
      setLastEviction(null);
      return [...prev, modelId];
    });
  };

  const undoLastEviction = () => {
    if (!lastEviction) return;
    setSelectedCompareIds((prev) => {
      const withoutAdded = prev.filter((id) => id !== lastEviction.addedId);
      if (withoutAdded.includes(lastEviction.evictedId)) return withoutAdded;
      return [lastEviction.evictedId, ...withoutAdded].slice(0, 4);
    });
    setCompareNotice(null);
    setLastEviction(null);
  };

  const handleResetAllDefaults = () => {
    const g24 = GPUS.find((g) => g.vramGb === 24) ?? GPUS[0];
    setSelectedGpu(g24);
    setSelectedQuant('q4');
    setContextK(32);
    setKvQuantQ8(false);
    setTierFilter('all');
    setFitFilter('runnable-only');
    setArchFilter('all');
  };

  useEffect(() => {
    if (currentPage !== 'workbench' || !hardwareDeckRef.current) {
      setShowStickyRig(false);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        setShowStickyRig(!entry.isIntersecting);
      },
      { threshold: 0, rootMargin: '-64px 0px 0px 0px' }
    );
    observer.observe(hardwareDeckRef.current);
    return () => observer.disconnect();
  }, [currentPage]);

  useEffect(() => {
    return () => {
      if (compareNoticeTimerRef.current) window.clearTimeout(compareNoticeTimerRef.current);
    };
  }, []);

  // Persist rig & compare state to URL query params and localStorage
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const state: SavedRigState = {
      gpuId: selectedGpu.id,
      quant: selectedQuant,
      contextK,
      kv8: kvQuantQ8,
      tier: tierFilter,
      fit: fitFilter,
      arch: archFilter,
      cmp: selectedCompareIds,
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      const params = new URLSearchParams();
      if (selectedGpu.id !== 'gpu-24gb') params.set('gpu', selectedGpu.id);
      if (selectedQuant !== 'q4') params.set('q', selectedQuant);
      if (contextK !== 32) params.set('ctx', String(contextK));
      if (kvQuantQ8) params.set('kv8', '1');
      if (tierFilter !== 'all') params.set('tier', tierFilter);
      if (fitFilter !== 'runnable-only') params.set('fit', fitFilter);
      if (archFilter !== 'all') params.set('arch', archFilter);
      if (selectedCompareIds.length > 0) params.set('cmp', selectedCompareIds.join(','));
      const qs = params.toString();
      const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`;
      window.history.replaceState(null, '', nextUrl);
    } catch {
      // Ignore storage/history restrictions
    }
  }, [
    selectedGpu.id,
    selectedQuant,
    contextK,
    kvQuantQ8,
    tierFilter,
    fitFilter,
    archFilter,
    selectedCompareIds,
  ]);

  const removeCompareModel = (modelId: string) => {
    setSelectedCompareIds((prev) => prev.filter((id) => id !== modelId));
  };

  const clearCompare = () => {
    setSelectedCompareIds([]);
  };

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
      localStorage.setItem('locai-theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('locai-theme', 'light');
    }
  }, [darkMode]);

  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash.toLowerCase();
      if (
        hash.startsWith('#/hosting') ||
        hash.startsWith('#hosting') ||
        hash.startsWith('#/tools') ||
        hash.startsWith('#tools')
      ) {
        setCurrentPage('hosting');
      } else if (
        hash.startsWith('#/guide') ||
        hash.startsWith('#guide') ||
        hash.startsWith('#faq') ||
        hash.startsWith('#quant-guide')
      ) {
        setCurrentPage('guide');
      } else {
        setCurrentPage('workbench');
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const navigateTo = (page: ActivePage, anchor?: string) => {
    setCurrentPage(page);
    if (page === 'hosting') {
      window.location.hash = anchor ? `#/hosting#${anchor}` : '#/hosting';
    } else if (page === 'guide') {
      window.location.hash = anchor ? `#/guide#${anchor}` : '#/guide';
    } else {
      window.location.hash = anchor ? `#${anchor}` : '#/';
    }
    if (anchor) {
      setTimeout(() => {
        document.getElementById(anchor)?.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  useEffect(() => {
    const isAnyModalOpen = Boolean(inspectedModel) || compareModalOpen || feedbackOpen;
    if (isAnyModalOpen) {
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = prevOverflow;
      };
    }
  }, [inspectedModel, compareModalOpen, feedbackOpen]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = document.activeElement?.tagName;
      if (e.key === '/' && tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') {
        e.preventDefault();
        focusSearch();
      } else if (e.key === 'Escape') {
        setInspectedModel(null);
        setFeedbackOpen(false);
        setCompareModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentPage]);

  const focusSearch = () => {
    if (currentPage !== 'workbench') {
      navigateTo('workbench');
      setTimeout(() => {
        searchInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        searchInputRef.current?.focus();
      }, 250);
    } else {
      searchInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(() => searchInputRef.current?.focus(), 200);
    }
  };

  const enrichedItems: EnrichedModel[] = useMemo(() => {
    const subset =
      tierFilter === 'all' ? MODELS : MODELS.filter((m) => m.sizeTier === tierFilter);
    return subset.map((model) => ({
      model,
      vram: estimateModelVram(model, selectedQuant, contextK, kvQuantQ8, selectedGpu),
    }));
  }, [tierFilter, selectedQuant, contextK, kvQuantQ8, selectedGpu]);

  const fittingCount = useMemo(
    () => enrichedItems.filter((i) => i.vram.isRunnable).length,
    [enrichedItems]
  );

  const offloadCount = useMemo(
    () => enrichedItems.filter((i) => i.vram.fitStatus === 'offload').length,
    [enrichedItems]
  );

  const hasCustomFilters =
    tierFilter !== 'all' || fitFilter !== 'runnable-only' || archFilter !== 'all';

  // Compared models list for comparison modal
  const comparedModelItems: ComparedModelItem[] = useMemo(() => {
    return selectedCompareIds
      .map((id) => {
        const found = MODELS.find((m) => m.id === id);
        if (!found) return null;
        return {
          model: found,
          vram: estimateModelVram(found, selectedQuant, contextK, kvQuantQ8, selectedGpu),
        };
      })
      .filter((item): item is ComparedModelItem => item !== null);
  }, [selectedCompareIds, selectedQuant, contextK, kvQuantQ8, selectedGpu]);

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 transition-colors dark:bg-[#090b10] dark:text-slate-100">
      <Navbar
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
        onFocusSearch={focusSearch}
        onOpenFeedback={() => openFeedbackModal('')}
        modelCount={MODELS.length}
        currentPage={currentPage}
        onNavigate={navigateTo}
      />

      {currentPage === 'workbench' ? (
        <>
          {/* Silicon Workbench Rig Header with Blueprint Grid */}
          <section className="bg-workbench-grid relative border-b border-slate-200/80 pt-3.5 pb-4 dark:border-slate-800/80">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
              {/* Top Workbench Title + Hardware Class Selector Chips */}
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <h1 className="font-display text-lg font-bold tracking-tight text-slate-950 sm:text-xl dark:text-white">
                  Local LLM VRAM Workbench
                </h1>

                <nav
                  aria-label="Hardware parameter classes"
                  className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-slate-200/80 bg-white/80 p-1 backdrop-blur-sm dark:border-slate-800/80 dark:bg-[#11151f]/80"
                >
                  {TIER_TABS.map((tab) => {
                    const active = tierFilter === tab.key;
                    const count =
                      tab.key === 'all'
                        ? MODELS.length
                        : MODELS.filter((m) => m.sizeTier === tab.key).length;
                    return (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() => setTierFilter(tab.key)}
                        title={tab.hint}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-all duration-150 ${
                          active
                            ? 'bg-slate-950 font-semibold text-white shadow-2xs dark:bg-white dark:text-slate-950'
                            : 'text-slate-700 hover:bg-slate-100/80 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-slate-800/60 dark:hover:text-white'
                        }`}
                      >
                        <span>{tab.label}</span>
                        <span
                          className={`rounded px-1.5 py-0.5 font-mono-num text-[11px] ${
                            active
                              ? 'bg-white/20 text-white dark:bg-slate-950/15 dark:text-slate-950'
                              : 'bg-slate-200/80 text-slate-700 dark:bg-slate-800/80 dark:text-slate-300'
                          }`}
                        >
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </nav>
              </div>

              {/* Rig Configuration Deck */}
              <div ref={hardwareDeckRef} className="mt-3">
                <HardwareBar
                  gpus={GPUS}
                  selectedGpu={selectedGpu}
                  onSelectGpu={setSelectedGpu}
                  quantLevels={QUANT_LEVELS}
                  selectedQuant={selectedQuant}
                  onSelectQuant={setSelectedQuant}
                  contextK={contextK}
                  onSelectContextK={setContextK}
                  kvQuantQ8={kvQuantQ8}
                  onToggleKvQuant={() => setKvQuantQ8((v) => !v)}
                  fittingCount={fittingCount}
                  offloadCount={offloadCount}
                  totalCount={enrichedItems.length}
                  onResetDefaults={handleResetAllDefaults}
                  fitFilter={fitFilter}
                  onChangeFitFilter={setFitFilter}
                  onEnsureOnlyFitsGpu={() => setFitFilter('runnable-only')}
                  hasCustomFilters={hasCustomFilters}
                />
              </div>
            </div>
          </section>

          {/* Compact Sticky Rig Switcher when HardwareBar scrolls out of view */}
          {showStickyRig && (
            <div
              role="region"
              aria-label="Active rig summary"
              className="sticky top-[57px] z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md shadow-2xs dark:border-slate-800/80 dark:bg-[#0d111a]/95"
            >
              <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-1.5 text-xs sm:px-6 lg:px-8">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono-num font-bold text-teal-800 dark:text-teal-300">
                    {selectedGpu.shortLabel}
                  </span>
                  <span className="text-slate-300 dark:text-slate-700">·</span>
                  <select
                    aria-label="Quick switch quantization"
                    value={selectedQuant}
                    onChange={(e) => setSelectedQuant(e.target.value as QuantKey)}
                    className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono-num text-xs font-semibold text-slate-900 uppercase dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    {QUANT_LEVELS.map((q) => (
                      <option key={q.key} value={q.key}>
                        {q.key.toUpperCase()}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Quick switch context window"
                    value={contextK}
                    onChange={(e) => setContextK(Number(e.target.value))}
                    className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono-num text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    {[8, 32, 64, 128].map((k) => (
                      <option key={k} value={k}>
                        {k}K ctx
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    aria-pressed={kvQuantQ8}
                    onClick={() => setKvQuantQ8((v) => !v)}
                    className={`rounded-md border px-2 py-0.5 font-mono-num text-[11px] font-semibold transition ${
                      kvQuantQ8
                        ? 'border-teal-700/40 bg-teal-700/15 text-teal-900 dark:border-teal-400/40 dark:bg-teal-400/15 dark:text-teal-300'
                        : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    Q8 KV: {kvQuantQ8 ? 'ON' : 'OFF'}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                  className="text-xs font-semibold text-teal-800 hover:underline dark:text-teal-400"
                >
                  Change GPU ↑
                </button>
              </div>
            </div>
          )}

          {/* Main Workbench Content */}
          <main className="mx-auto max-w-7xl space-y-10 sm:space-y-12 px-4 py-5 sm:px-6 lg:px-8">
            <BenchmarkCharts
              items={enrichedItems}
              selectedGpu={selectedGpu}
              selectedQuant={selectedQuant}
              contextK={contextK}
              onSelectModel={setInspectedModel}
              selectedCompareIds={selectedCompareIds}
              onToggleCompare={toggleCompare}
              fitFilter={fitFilter}
              onChangeFitFilter={setFitFilter}
              archFilter={archFilter}
              onChangeArchFilter={setArchFilter}
            />

            <ModelLeaderboard
              items={enrichedItems}
              selectedGpu={selectedGpu}
              selectedQuant={selectedQuant}
              contextK={contextK}
              searchInputRef={searchInputRef}
              onSelectModel={setInspectedModel}
              onRequestMissingModel={(name) => openFeedbackModal(name ?? '')}
              selectedCompareIds={selectedCompareIds}
              onToggleCompare={toggleCompare}
              fitFilter={fitFilter}
              onChangeFitFilter={setFitFilter}
              archFilter={archFilter}
              onChangeArchFilter={setArchFilter}
            />

            <BandwidthLeaderboard entries={BANDWIDTH_ENTRIES} selectedGpu={selectedGpu} />
          </main>
        </>
      ) : currentPage === 'hosting' ? (
        <main>
          <HostingToolsPage
            tools={HOSTING_TOOLS}
            onBackToWorkbench={() => navigateTo('workbench')}
          />
        </main>
      ) : (
        <main>
          <GuidePage
            levels={QUANT_LEVELS}
            formats={QUANT_FORMATS}
            selectedQuant={selectedQuant}
            onSelectQuant={setSelectedQuant}
            faqs={FAQS}
            onBackToWorkbench={() => navigateTo('workbench')}
          />
        </main>
      )}

      {/* Floating Comparison Dock Bar when models are selected */}
      {selectedCompareIds.length > 0 && (
        <aside
          aria-label="Model comparison tray"
          className="fixed right-3 bottom-4 left-3 z-40 flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-slate-700/80 bg-[#0d111a]/95 px-3.5 py-2.5 text-white shadow-2xl backdrop-blur-md animate-fade-in sm:right-auto sm:left-1/2 sm:w-auto sm:max-w-[94vw] sm:-translate-x-1/2 sm:flex-nowrap sm:px-4"
        >
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 shrink-0 text-teal-400" />
            <span className="whitespace-nowrap text-xs font-semibold">
              Comparing ({selectedCompareIds.length}/4)
            </span>
            {compareNotice && (
              <span
                role="status"
                className="inline-flex items-center gap-1.5 rounded-md bg-amber-500/20 px-2 py-0.5 text-[11px] font-medium text-amber-200"
              >
                <span>{compareNotice}</span>
                {lastEviction && (
                  <button
                    type="button"
                    onClick={undoLastEviction}
                    className="rounded bg-amber-400 px-1.5 py-0.5 text-[11px] font-bold text-slate-950 transition hover:bg-amber-300"
                  >
                    Undo
                  </button>
                )}
              </span>
            )}
          </div>

          <div className="flex max-w-full items-center gap-1.5 overflow-x-auto py-0.5 no-scrollbar sm:max-w-md">
            {selectedCompareIds.map((id) => {
              const m = MODELS.find((mod) => mod.id === id);
              if (!m) return null;
              return (
                <span
                  key={id}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2 py-0.5 text-[11px] font-medium text-slate-200"
                >
                  <span className="max-w-[100px] truncate">{m.name}</span>
                  <button
                    type="button"
                    onClick={() => removeCompareModel(id)}
                    aria-label={`Remove ${m.name} from comparison`}
                    className="rounded p-0.5 text-slate-300 hover:bg-slate-700 hover:text-white"
                    title={`Remove ${m.name}`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              );
            })}
          </div>

          <div className="flex items-center gap-2 border-slate-700/80 sm:border-l sm:pl-2">
            <button
              type="button"
              disabled={selectedCompareIds.length < 2}
              onClick={() => setCompareModalOpen(true)}
              className="whitespace-nowrap inline-flex items-center gap-1.5 rounded-xl bg-teal-400 px-3 py-1.5 text-xs font-bold text-slate-950 shadow-xs transition hover:bg-teal-300 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <span>
                {selectedCompareIds.length < 2
                  ? 'Select 1 more to compare'
                  : 'Compare Side-by-Side'}
              </span>
              {selectedCompareIds.length >= 2 && <ArrowRight className="h-3.5 w-3.5" />}
            </button>

            <button
              type="button"
              onClick={clearCompare}
              aria-label="Clear comparison list"
              className="rounded-lg p-1.5 text-slate-300 transition hover:bg-slate-800 hover:text-white"
              title="Clear comparison list"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </aside>
      )}

      {/* Footer */}
      <footer
        className={`border-t border-slate-200/80 bg-white pt-10 text-xs text-slate-600 dark:border-slate-800 dark:bg-[#0b0e14] dark:text-slate-400 ${
          selectedCompareIds.length > 0 ? 'pb-28' : 'pb-10'
        }`}
      >
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-4 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div>
            <span className="font-display text-sm font-bold text-slate-950 dark:text-white">
              LOCAI // VRAM LAB
            </span>{' '}
            — Independent local AI hardware sizing &amp; benchmark matrix.
          </div>
          <div className="flex flex-wrap items-center gap-4 font-medium">
            <button
              type="button"
              onClick={() => navigateTo('workbench')}
              className="hover:text-teal-700 dark:hover:text-teal-400"
            >
              GPU Workbench
            </button>
            <button
              type="button"
              onClick={() => navigateTo('hosting')}
              className="hover:text-teal-700 dark:hover:text-teal-400"
            >
              Host Locally
            </button>
            <button
              type="button"
              onClick={() => navigateTo('guide')}
              className="hover:text-teal-600 dark:hover:text-teal-400"
            >
              Quantization Guide &amp; FAQ
            </button>
            <a
              href="https://github.com/msandbu/locai-vram-lab"
              target="_blank"
              rel="noreferrer"
              className="hover:text-teal-600 dark:hover:text-teal-400 font-semibold"
            >
              GitHub Repo
            </a>
            <button
              type="button"
              onClick={() => openFeedbackModal('')}
              className="font-semibold text-teal-700 hover:underline dark:text-teal-400"
            >
              Suggest Missing Model
            </button>
            <a
              href="https://docs.unsloth.ai/"
              target="_blank"
              rel="noreferrer"
              className="hover:text-teal-600 dark:hover:text-teal-400"
            >
              Unsloth Docs
            </a>
            <a
              href="https://huggingface.co/unsloth"
              target="_blank"
              rel="noreferrer"
              className="hover:text-teal-600 dark:hover:text-teal-400"
            >
              Hugging Face GGUF
            </a>
            <a
              href="https://artificialanalysis.ai/models/open-source"
              target="_blank"
              rel="noreferrer"
              className="hover:text-teal-600 dark:hover:text-teal-400"
            >
              Artificial Analysis
            </a>
          </div>
        </div>
      </footer>

      {/* Model Detail Modal */}
      <ModelDetailModal
        model={inspectedModel}
        onClose={() => setInspectedModel(null)}
        selectedGpu={selectedGpu}
        selectedQuant={selectedQuant}
        onSelectQuant={setSelectedQuant}
        quantLevels={QUANT_LEVELS}
        contextK={contextK}
        kvQuantQ8={kvQuantQ8}
        isCompared={inspectedModel ? selectedCompareIds.includes(inspectedModel.id) : false}
        onToggleCompare={toggleCompare}
      />

      {/* Model Side-by-Side Comparison Modal */}
      <ModelCompareModal
        isOpen={compareModalOpen}
        onClose={() => setCompareModalOpen(false)}
        models={comparedModelItems}
        selectedGpu={selectedGpu}
        selectedQuant={selectedQuant}
        contextK={contextK}
        kvQuantQ8={kvQuantQ8}
        onRemoveModel={removeCompareModel}
        onOpenDetails={(m) => {
          setCompareModalOpen(false);
          setInspectedModel(m);
        }}
      />

      {/* Suggest Missing Model Modal */}
      <FeedbackModal
        isOpen={feedbackOpen}
        onClose={() => setFeedbackOpen(false)}
        githubRepoUrl={siteConfigRaw.githubRepoUrl}
        issueLabels={siteConfigRaw.issueLabels}
        initialModelName={suggestedModelName}
      />
    </div>
  );
};

export default App;
