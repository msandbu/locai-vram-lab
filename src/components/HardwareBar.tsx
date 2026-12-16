import React, { useEffect, useState } from 'react';
import { GpuPreset, QuantKey, QuantLevelInfo } from '../types/models';
import { FitFilter } from './BenchmarkCharts';
import { getEstimatedUsableVram } from '../utils/vram';
import {
  detectLocalGpu,
  findClosestGpuPreset,
  GpuDetectionResult,
} from '../utils/gpuDetect';
import {
  HardDrive,
  Layers,
  Sparkles,
  SlidersHorizontal,
  Zap,
  RotateCcw,
  Info,
  Cpu,
  Loader2,
  CheckCircle2,
  AlertCircle,
  X,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

interface HardwareBarProps {
  gpus: GpuPreset[];
  selectedGpu: GpuPreset;
  onSelectGpu: (gpu: GpuPreset) => void;
  quantLevels: QuantLevelInfo[];
  selectedQuant: QuantKey;
  onSelectQuant: (q: QuantKey) => void;
  contextK: number;
  onSelectContextK: (k: number) => void;
  kvQuantQ8: boolean;
  onToggleKvQuant: () => void;
  fittingCount: number;
  offloadCount?: number;
  totalCount: number;
  onResetDefaults?: () => void;
  fitFilter?: FitFilter;
  onChangeFitFilter?: (f: FitFilter) => void;
  onEnsureOnlyFitsGpu?: () => void;
  hasCustomFilters?: boolean;
}

const CONTEXT_OPTIONS = [8, 32, 64, 128];

export const HardwareBar: React.FC<HardwareBarProps> = ({
  gpus,
  selectedGpu,
  onSelectGpu,
  quantLevels,
  selectedQuant,
  onSelectQuant,
  contextK,
  onSelectContextK,
  kvQuantQ8,
  onToggleKvQuant,
  fittingCount,
  offloadCount = 0,
  totalCount,
  onResetDefaults,
  fitFilter = 'runnable-only',
  onChangeFitFilter,
  onEnsureOnlyFitsGpu,
  hasCustomFilters = false,
}) => {
  const [showVramInfo, setShowVramInfo] = useState(false);
  const [showQuantInfo, setShowQuantInfo] = useState(false);
  const [showContextInfo, setShowContextInfo] = useState(false);
  const [detectingGpu, setDetectingGpu] = useState(false);
  const [detectedGpu, setDetectedGpu] = useState<GpuDetectionResult | null>(null);
  const [mobileExpanded, setMobileExpanded] = useState(false);
  const [gpuGroup, setGpuGroup] = useState<'consumer' | 'workstation'>(() =>
    selectedGpu.vramGb <= 32 ? 'consumer' : 'workstation'
  );

  useEffect(() => {
    setGpuGroup(selectedGpu.vramGb <= 32 ? 'consumer' : 'workstation');
  }, [selectedGpu.vramGb]);

  const consumerGpus = gpus.filter((g) => g.vramGb <= 32);
  const workstationGpus = gpus.filter((g) => g.vramGb > 32);
  const visibleGpus = gpuGroup === 'consumer' ? consumerGpus : workstationGpus;

  const handleDetectGpu = async () => {
    if (detectingGpu) return;
    setDetectingGpu(true);
    try {
      const result = await detectLocalGpu(gpus);
      setDetectedGpu(result);
      if (result.matchedPreset) {
        setGpuGroup(result.matchedPreset.vramGb <= 32 ? 'consumer' : 'workstation');
        onSelectGpu(result.matchedPreset);
        onEnsureOnlyFitsGpu?.();
      }
    } finally {
      setDetectingGpu(false);
    }
  };

  const handleSelectCandidateVram = (vramGb: number) => {
    const preset = findClosestGpuPreset(vramGb, gpus);
    setGpuGroup(preset.vramGb <= 32 ? 'consumer' : 'workstation');
    onSelectGpu(preset);
    onEnsureOnlyFitsGpu?.();
    setDetectedGpu((prev) =>
      prev
        ? {
            ...prev,
            detectedVramGb: vramGb,
            matchedPreset: preset,
            status: 'exact',
            note: `Set to ${vramGb} GB (${preset.shortLabel} preset) for ${prev.gpuName}. Showing models that fit your hardware.`,
          }
        : null
    );
  };

  const activeQuantInfo = quantLevels.find((q) => q.key === selectedQuant);
  const fitRatio = totalCount > 0 ? Math.round((fittingCount / totalCount) * 100) : 0;
  const { physicalGb, systemReserveGb, usableGb } = getEstimatedUsableVram(selectedGpu);

  const isDefaultConfig =
    selectedGpu.vramGb === 24 &&
    selectedQuant === 'q4' &&
    contextK === 32 &&
    !kvQuantQ8 &&
    !hasCustomFilters;

  const onlyFitsGpu = fitFilter === 'runnable-only' && fittingCount > 0;
  const withOffloadActive = fitFilter === 'with-offload';

  const handleCycleFitFilter = () => {
    if (!onChangeFitFilter) return;
    if (fitFilter === 'runnable-only') {
      onChangeFitFilter(offloadCount > 0 ? 'with-offload' : 'all');
    } else if (fitFilter === 'with-offload') {
      onChangeFitFilter('all');
    } else {
      onChangeFitFilter('runnable-only');
    }
  };

  const handleReset = () => {
    if (onResetDefaults) {
      onResetDefaults();
    } else {
      const g24 = gpus.find((g) => g.vramGb === 24);
      if (g24) onSelectGpu(g24);
      onSelectQuant('q4');
      onSelectContextK(32);
      if (kvQuantQ8) onToggleKvQuant();
    }
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm dark:border-slate-800 dark:bg-[#11151f]">
      {/* Top Header & Telemetry Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-200/70 bg-slate-50/70 px-4 py-2.5 sm:px-5 dark:border-slate-800/70 dark:bg-[#0c0f17]">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2">
            <div className="flex h-6 w-6 items-center justify-center rounded-md bg-teal-700/10 text-teal-700 dark:bg-teal-400/10 dark:text-teal-400">
              <SlidersHorizontal className="h-3.5 w-3.5" />
            </div>
            <span className="font-display text-xs font-bold tracking-tight text-slate-900 uppercase dark:text-white">
              Hardware Sizing
            </span>
          </div>
          <span className="font-mono-num text-xs font-semibold text-slate-700 sm:hidden dark:text-slate-200">
            {selectedGpu.shortLabel} · {selectedQuant.toUpperCase()} · {contextK}K
          </span>
        </div>

        {/* Telemetry, Detect GPU & Reset Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Detect my GPU Button */}
          <button
            type="button"
            onClick={handleDetectGpu}
            disabled={detectingGpu}
            title="Detect your graphics card via WebGPU / WebGL and automatically match your VRAM budget"
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-teal-700/35 bg-teal-700/10 px-2.5 py-1 text-xs font-semibold text-teal-800 shadow-2xs transition hover:border-teal-700/60 hover:bg-teal-700/15 disabled:cursor-wait disabled:opacity-70 sm:min-h-0 dark:border-teal-400/35 dark:bg-teal-400/10 dark:text-teal-300 dark:hover:bg-teal-400/20"
          >
            {detectingGpu ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Cpu className="h-3.5 w-3.5" />
            )}
            <span>{detectingGpu ? 'Detecting…' : 'Detect my GPU'}</span>
          </button>

          {/* Interactive Runnable Filter Pill (synced 3-state) */}
          <button
            type="button"
            onClick={handleCycleFitFilter}
            aria-pressed={onlyFitsGpu || withOffloadActive}
            title="Click to cycle hardware fit filter: Fits GPU -> + Offload -> All Models"
            className={`inline-flex min-h-9 items-center gap-2 rounded-lg border px-2.5 py-1 text-xs font-semibold transition sm:min-h-0 ${
              onlyFitsGpu
                ? 'border-teal-700 bg-teal-700 text-white shadow-2xs dark:border-teal-500 dark:bg-teal-500 dark:text-slate-950'
                : withOffloadActive
                ? 'border-slate-900 bg-slate-900 text-white shadow-2xs dark:border-white dark:bg-white dark:text-slate-950'
                : 'border-teal-700/30 bg-teal-700/10 text-teal-800 hover:bg-teal-700/15 dark:border-teal-400/30 dark:bg-teal-400/10 dark:text-teal-300'
            }`}
          >
            <span
              className={`flex h-2 w-2 rounded-full ${
                onlyFitsGpu || withOffloadActive
                  ? 'bg-white dark:bg-slate-950'
                  : 'bg-teal-600 dark:bg-teal-400'
              }`}
            />
            <span className="font-mono-num">
              {onlyFitsGpu
                ? `Fits ${selectedGpu.shortLabel} (${fittingCount})`
                : withOffloadActive
                ? `+ Offload (${fittingCount + offloadCount})`
                : `${fittingCount}/${totalCount} fit ${selectedGpu.shortLabel} (${fitRatio}%)`}
            </span>
          </button>

          {/* Mobile Configure Drawer Toggle */}
          <button
            type="button"
            onClick={() => setMobileExpanded((v) => !v)}
            aria-expanded={mobileExpanded}
            className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 shadow-2xs sm:hidden dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <span>{mobileExpanded ? 'Hide' : 'Tune'}</span>
            {mobileExpanded ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>

          {/* Reset to Default Button */}
          <button
            type="button"
            onClick={() => {
              setDetectedGpu(null);
              setGpuGroup('consumer');
              handleReset();
            }}
            disabled={isDefaultConfig && !detectedGpu}
            title="Reset configuration to 24 GB, Q4, 32K context"
            className={`hidden min-h-9 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-all sm:inline-flex sm:min-h-0 ${
              isDefaultConfig && !detectedGpu
                ? 'cursor-not-allowed border-transparent text-slate-500 opacity-50 dark:text-slate-400'
                : 'border-slate-300 bg-white text-slate-700 shadow-2xs hover:border-slate-400 hover:text-slate-950 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-slate-600'
            }`}
          >
            <RotateCcw className="h-3 w-3" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Detected GPU Status Banner */}
      {detectedGpu && (
        <div
          role="status"
          className={`animate-fade-in border-b px-5 py-3 text-xs ${
            detectedGpu.status === 'exact'
              ? 'border-teal-500/20 bg-teal-500/[0.06] dark:border-teal-400/20 dark:bg-teal-950/30'
              : detectedGpu.status === 'unified' || detectedGpu.status === 'multi-variant'
              ? 'border-cyan-500/25 bg-cyan-500/[0.06] dark:border-cyan-400/20 dark:bg-cyan-950/30'
              : 'border-amber-500/25 bg-amber-500/[0.07] dark:border-amber-400/20 dark:bg-amber-950/30'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              {detectedGpu.status === 'exact' ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400" />
              ) : detectedGpu.status === 'unified' || detectedGpu.status === 'multi-variant' ? (
                <Cpu className="mt-0.5 h-4 w-4 shrink-0 text-cyan-600 dark:text-cyan-400" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              )}

              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-display font-bold text-slate-950 dark:text-white">
                    {detectedGpu.gpuName}
                  </span>
                  {detectedGpu.detectedVramGb && (
                    <span className="rounded-md bg-teal-600/15 px-1.5 py-0.5 font-mono-num text-[11px] font-bold text-teal-800 dark:bg-teal-400/15 dark:text-teal-300">
                      {detectedGpu.detectedVramGb} GB{' '}
                      {detectedGpu.status === 'unified' ? 'Unified' : 'VRAM'}
                    </span>
                  )}
                  <span className="rounded-md border border-slate-200/80 bg-white/70 px-1.5 py-0.5 font-mono-num text-[11px] text-slate-600 dark:border-slate-700/80 dark:bg-slate-900/60 dark:text-slate-400">
                    via {detectedGpu.method}
                  </span>
                </div>

                <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                  {detectedGpu.note}
                </p>

                {detectedGpu.candidateVramOptions.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    <span className="text-[11px] font-semibold tracking-wider text-slate-600 uppercase dark:text-slate-400">
                      Confirm memory:
                    </span>
                    {detectedGpu.candidateVramOptions.map((gb) => {
                      const isCurrent = selectedGpu.vramGb === findClosestGpuPreset(gb, gpus).vramGb;
                      return (
                        <button
                          key={gb}
                          type="button"
                          onClick={() => handleSelectCandidateVram(gb)}
                          className={`rounded-md px-2 py-0.5 font-mono-num text-[11px] font-semibold transition ${
                            isCurrent
                              ? 'bg-teal-600 text-white shadow-2xs dark:bg-teal-500 dark:text-slate-950'
                              : 'border border-slate-200 bg-white text-slate-700 hover:border-teal-500/50 hover:text-teal-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-teal-400/50 dark:hover:text-teal-300'
                          }`}
                        >
                          {gb} GB
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setDetectedGpu(null)}
              aria-label="Dismiss GPU detection banner"
              className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-200/60 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Visual Memory Allocation & Headroom Bar */}
      <div className="border-b border-slate-100 bg-slate-50/40 px-4 py-2 sm:px-5 dark:border-slate-800/40 dark:bg-[#0e121b]">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs">
            <span className="font-mono-num font-bold text-slate-900 dark:text-white">
              {physicalGb >= 1024 ? `${physicalGb / 1024} TB` : `${physicalGb} GB`} Physical
            </span>
            <span className="hidden text-slate-300 sm:inline dark:text-slate-600">·</span>
            <span className="font-mono-num font-semibold text-teal-800 dark:text-teal-400">
              ~{usableGb >= 1024 ? `${(usableGb / 1024).toFixed(1)} TB` : `${usableGb} GB`} Usable
            </span>
            <span className="hidden text-slate-300 sm:inline dark:text-slate-600">·</span>
            <span className="font-mono-num text-slate-600 dark:text-slate-400">
              ~{systemReserveGb} GB OS Reserve
            </span>
          </div>

          <div className="flex items-center gap-1 font-mono-num text-xs text-slate-600 dark:text-slate-400">
            <Zap className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              {selectedGpu.bandwidthGbS} GB/s
            </span>
            <span>bandwidth</span>
          </div>
        </div>

        {/* Visual Allocation Strip */}
        <div className="mt-1.5 flex h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
          <div
            className="h-full bg-teal-700 transition-all duration-300 dark:bg-teal-500"
            style={{ width: `${Math.round((usableGb / physicalGb) * 100)}%` }}
            title={`Usable for Model: ${usableGb} GB (${Math.round((usableGb / physicalGb) * 100)}%)`}
          />
          <div
            className="h-full bg-slate-400/60 transition-all duration-300 dark:bg-slate-600"
            style={{ width: `${Math.round((systemReserveGb / physicalGb) * 100)}%` }}
            title={`System & Display Buffer: ${systemReserveGb} GB (${Math.round((systemReserveGb / physicalGb) * 100)}%)`}
          />
        </div>
      </div>

      {/* Always-visible compact GPU VRAM quick-picker on mobile (<640px) */}
      <div className="flex items-center gap-1.5 overflow-x-auto border-b border-slate-100 bg-white px-4 py-2 sm:hidden no-scrollbar dark:border-slate-800/60 dark:bg-[#11151f]">
        <span className="shrink-0 text-[11px] font-semibold text-slate-600 dark:text-slate-400">
          VRAM:
        </span>
        {gpus.map((gpu) => {
          const active = gpu.id === selectedGpu.id;
          return (
            <button
              key={gpu.id}
              type="button"
              aria-pressed={active}
              onClick={() => onSelectGpu(gpu)}
              className={`shrink-0 min-h-8 rounded-lg px-2.5 py-1 font-mono-num text-xs font-semibold transition ${
                active
                  ? 'bg-teal-700 text-white shadow-2xs dark:bg-teal-500 dark:text-slate-950'
                  : 'border border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              {gpu.shortLabel}
            </button>
          );
        })}
      </div>

      {/* Main Controls Grid (collapsible on <640px; GPU strip above stays always visible) */}
      <div
        className={`${
          mobileExpanded ? 'grid' : 'hidden sm:grid'
        } grid-cols-1 gap-4 px-4 py-3.5 sm:px-5 lg:grid-cols-12 lg:gap-5`}
      >
        {/* 1. GPU / Unified Memory Selector */}
        <div className="lg:col-span-5 flex flex-col justify-between">
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5">
                <HardDrive className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  VRAM / Unified Memory
                </span>
                <button
                  type="button"
                  aria-expanded={showVramInfo}
                  aria-label="Explain physical vs usable VRAM"
                  onClick={() => setShowVramInfo((v) => !v)}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-800 sm:h-5 sm:w-5 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                  title="Explain physical vs usable VRAM"
                >
                  <Info className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Group toggle: Consumer (8-32G) vs Workstation/Cluster (48G-1TB+) */}
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] dark:border-slate-800 dark:bg-slate-900">
                <button
                  type="button"
                  onClick={() => setGpuGroup('consumer')}
                  className={`rounded-md px-2 py-0.5 font-medium transition ${
                    gpuGroup === 'consumer'
                      ? 'bg-slate-950 font-semibold text-white dark:bg-white dark:text-slate-950'
                      : 'text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  8–32 GB
                </button>
                <button
                  type="button"
                  onClick={() => setGpuGroup('workstation')}
                  className={`rounded-md px-2 py-0.5 font-medium transition ${
                    gpuGroup === 'workstation'
                      ? 'bg-slate-950 font-semibold text-white dark:bg-white dark:text-slate-950'
                      : 'text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  48 GB–1 TB+
                </button>
              </div>
            </div>

            {showVramInfo && (
              <div className="mb-2 rounded-lg border border-teal-700/20 bg-teal-700/5 p-2 text-xs text-slate-700 dark:border-teal-400/20 dark:bg-teal-400/5 dark:text-slate-300">
                <strong>Physical vs. Usable VRAM:</strong> The OS, display server, and CUDA context reserve ~0.8–2.4 GB. Calculations budget for total footprint to prevent OOM crashes.
              </div>
            )}

            <div className="grid grid-cols-5 gap-1.5">
              {visibleGpus.map((gpu) => {
                const active = gpu.id === selectedGpu.id;
                return (
                  <button
                    key={gpu.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onSelectGpu(gpu)}
                    title={`${gpu.name} — ${gpu.examples} (${gpu.bandwidthGbS} GB/s)`}
                    className={`min-h-9 rounded-lg px-1.5 py-1.5 text-center font-mono-num text-xs font-semibold transition-all duration-150 sm:min-h-0 ${
                      active
                        ? 'border border-teal-700 bg-teal-700 text-white shadow-xs dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                        : 'border border-slate-200/90 bg-slate-50/70 text-slate-800 hover:border-slate-300 hover:bg-white dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-200 dark:hover:border-slate-700 dark:hover:bg-slate-800'
                    }`}
                  >
                    {gpu.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          <p className="mt-1.5 truncate text-xs text-slate-600 dark:text-slate-400">
            <span className="font-medium text-slate-800 dark:text-slate-300">
              {selectedGpu.category}:
            </span>{' '}
            {selectedGpu.examples}
          </p>
        </div>

        {/* 2. Weight Quantization Bit-Depth */}
        <div className="lg:col-span-4 flex flex-col justify-between">
          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
                <Layers className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
                Quantization
              </span>
              <button
                type="button"
                aria-expanded={showQuantInfo}
                aria-label="Explain quantization bits-per-weight and quality retention"
                onClick={() => setShowQuantInfo((v) => !v)}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-800 sm:h-5 sm:w-5 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                title="Explain quantization bpw & quality retention"
              >
                <Info className="h-3.5 w-3.5" />
              </button>
            </div>

            {showQuantInfo && (
              <div className="mb-2 rounded-lg border border-teal-700/20 bg-teal-700/5 p-2 text-xs text-slate-700 dark:border-teal-400/20 dark:bg-teal-400/5 dark:text-slate-300">
                <strong>Quantization (bits-per-weight):</strong> Q4 (4.65 bpw) saves ~70% VRAM while retaining ~99% coding quality. Q8 is near-lossless at double the memory.
              </div>
            )}

            <div className="grid grid-cols-6 gap-1.5">
              {quantLevels.map((q) => {
                const active = q.key === selectedQuant;
                return (
                  <button
                    key={q.key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onSelectQuant(q.key)}
                    title={`${q.label} (~${q.bitsPerWeight} bpw, ~${q.codingRetentionPct}% code quality)`}
                    className={`relative min-h-9 rounded-lg py-1.5 font-mono-num text-xs font-bold uppercase transition-all duration-150 sm:min-h-0 ${
                      active
                        ? 'border border-slate-950 bg-slate-950 text-white shadow-xs dark:border-white dark:bg-white dark:text-slate-950'
                        : 'border border-slate-200/90 bg-slate-50/70 text-slate-800 hover:border-slate-300 hover:bg-white dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-200 dark:hover:border-slate-700 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span>{q.key}</span>
                    {q.key === 'q4' && (
                      <span
                        className={`block text-[11px] leading-none font-normal lowercase ${
                          active
                            ? 'text-teal-300 dark:text-teal-700'
                            : 'text-teal-700 dark:text-teal-400'
                        }`}
                      >
                        rec
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-1.5 flex items-center justify-between text-xs">
            <span className="font-mono-num font-medium text-slate-800 dark:text-slate-200">
              {activeQuantInfo?.ggufTag} (~{activeQuantInfo?.bitsPerWeight} bpw)
              {selectedQuant === 'q4' ? ' · Rec.' : ''}
            </span>
            <span className="text-slate-600 dark:text-slate-400">
              {activeQuantInfo?.vramSavingsPct}% saved
            </span>
          </div>
        </div>

        {/* 3. Context Window & KV Cache Compression */}
        <div className="lg:col-span-3 flex flex-col justify-between">
          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <div className="flex items-center gap-1">
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  Context
                </span>
                <button
                  type="button"
                  aria-expanded={showContextInfo}
                  aria-label="Explain context window memory usage"
                  onClick={() => setShowContextInfo((v) => !v)}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-800 sm:h-5 sm:w-5 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                  title="Explain context window memory usage"
                >
                  <Info className="h-3.5 w-3.5" />
                </button>
              </div>
              <button
                type="button"
                aria-pressed={kvQuantQ8}
                onClick={onToggleKvQuant}
                className={`inline-flex min-h-8 items-center gap-1 rounded-md px-2 py-0.5 font-mono-num text-[11px] font-semibold transition-all sm:min-h-0 ${
                  kvQuantQ8
                    ? 'border border-teal-700/40 bg-teal-700/15 text-teal-900 shadow-2xs dark:border-teal-400/40 dark:bg-teal-400/15 dark:text-teal-300'
                    : 'border border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
                title="Enable 8-bit KV Cache (-ctk q8_0 -ctv q8_0) to cut context memory in half"
              >
                <Sparkles className="h-3 w-3" />
                Q8 KV: {kvQuantQ8 ? 'ON' : 'OFF'}
              </button>
            </div>

            {showContextInfo && (
              <div className="mb-2 rounded-lg border border-teal-700/20 bg-teal-700/5 p-2 text-xs text-slate-700 dark:border-teal-400/20 dark:bg-teal-400/5 dark:text-slate-300">
                <strong>Context &amp; KV Cache:</strong> Key-value states grow linearly with sequence length. Q8 KV compression cuts context VRAM by ~46%.
              </div>
            )}

            <div className="grid grid-cols-4 gap-1.5">
              {CONTEXT_OPTIONS.map((k) => {
                const active = contextK === k;
                return (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onSelectContextK(k)}
                    className={`min-h-9 rounded-lg py-1.5 font-mono-num text-xs font-semibold transition-all duration-150 sm:min-h-0 ${
                      active
                        ? 'border border-slate-950 bg-slate-950 text-white shadow-xs dark:border-white dark:bg-white dark:text-slate-950'
                        : 'border border-slate-200/90 bg-slate-50/70 text-slate-800 hover:border-slate-300 hover:bg-white dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-200 dark:hover:border-slate-700 dark:hover:bg-slate-800'
                    }`}
                  >
                    {k}K
                  </button>
                );
              })}
            </div>
          </div>

          <p className="mt-1.5 truncate text-xs text-slate-600 dark:text-slate-400">
            {kvQuantQ8 ? 'Q8_0 KV (-46% context VRAM)' : 'FP16 KV Cache (standard)'}
          </p>
        </div>

        {/* Mobile Reset Button inside Tune Drawer */}
        <div className="flex items-center justify-end border-t border-slate-100 pt-2.5 sm:hidden dark:border-slate-800/60">
          <button
            type="button"
            onClick={() => {
              setDetectedGpu(null);
              setGpuGroup('consumer');
              handleReset();
            }}
            disabled={isDefaultConfig && !detectedGpu}
            className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
              isDefaultConfig && !detectedGpu
                ? 'cursor-not-allowed border-slate-200 text-slate-400 opacity-60 dark:border-slate-800'
                : 'border-slate-300 bg-white text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
            }`}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset Rig &amp; Filters</span>
          </button>
        </div>
      </div>
    </div>
  );
};
