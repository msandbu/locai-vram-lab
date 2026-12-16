import React, { useState } from 'react';
import { GpuPreset, QuantKey, QuantLevelInfo } from '../types/models';
import { getEstimatedUsableVram } from '../utils/vram';
import {
  detectLocalGpu,
  findClosestGpuPreset,
  GpuDetectionResult,
} from '../utils/gpuDetect';
import {
  RotateCcw,
  Cpu,
  Loader2,
  CheckCircle2,
  AlertCircle,
  X,
  Sparkles,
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
  onResetDefaults?: () => void;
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
  onResetDefaults,
  onEnsureOnlyFitsGpu,
  hasCustomFilters = false,
}) => {
  const [detectingGpu, setDetectingGpu] = useState(false);
  const [detectedGpu, setDetectedGpu] = useState<GpuDetectionResult | null>(null);

  const handleDetectGpu = async () => {
    if (detectingGpu) return;
    setDetectingGpu(true);
    try {
      const result = await detectLocalGpu(gpus);
      setDetectedGpu(result);
      if (result.matchedPreset) {
        onSelectGpu(result.matchedPreset);
        onEnsureOnlyFitsGpu?.();
      }
    } finally {
      setDetectingGpu(false);
    }
  };

  const handleSelectCandidateVram = (vramGb: number) => {
    const preset = findClosestGpuPreset(vramGb, gpus);
    onSelectGpu(preset);
    onEnsureOnlyFitsGpu?.();
    setDetectedGpu((prev) =>
      prev
        ? {
            ...prev,
            detectedVramGb: vramGb,
            matchedPreset: preset,
            status: 'exact',
            note: `Set to ${vramGb} GB (${preset.shortLabel}) for ${prev.gpuName}.`,
          }
        : null
    );
  };

  const { usableGb } = getEstimatedUsableVram(selectedGpu);

  const isDefaultConfig =
    selectedGpu.vramGb === 24 &&
    selectedQuant === 'q4' &&
    contextK === 32 &&
    !kvQuantQ8 &&
    !hasCustomFilters;

  const handleReset = () => {
    setDetectedGpu(null);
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
    <div className="sticky top-[57px] z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md dark:border-slate-800/80 dark:bg-[#0d111a]/95">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2.5 px-4 py-2 sm:px-6 lg:px-8">
        {/* Left: Compact Single-Row Rig Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* GPU Selector */}
          <select
            aria-label="Select GPU or Unified Memory tier"
            value={selectedGpu.id}
            onChange={(e) => {
              const found = gpus.find((g) => g.id === e.target.value);
              if (found) onSelectGpu(found);
            }}
            className="h-8.5 rounded-lg border border-slate-300/90 bg-white px-2.5 font-mono-num text-xs font-semibold text-slate-900 shadow-2xs transition hover:border-slate-400 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          >
            {gpus.map((gpu) => (
              <option key={gpu.id} value={gpu.id}>
                {gpu.shortLabel} — {gpu.examples.split(',')[0]}
              </option>
            ))}
          </select>

          {/* Detect GPU */}
          <button
            type="button"
            onClick={handleDetectGpu}
            disabled={detectingGpu}
            title="Detect your graphics card via WebGPU / WebGL and match your VRAM budget"
            className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-teal-700/35 bg-teal-700/10 px-2.5 text-xs font-semibold text-teal-800 transition hover:bg-teal-700/15 disabled:cursor-wait disabled:opacity-70 dark:border-teal-400/35 dark:bg-teal-400/10 dark:text-teal-300 dark:hover:bg-teal-400/20"
          >
            {detectingGpu ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Cpu className="h-3.5 w-3.5" />
            )}
            <span>{detectingGpu ? 'Detecting…' : 'Detect GPU'}</span>
          </button>

          <span className="hidden h-4 w-px bg-slate-200 sm:inline-block dark:bg-slate-800" />

          {/* Quantization Selector */}
          <select
            aria-label="Select quantization precision"
            value={selectedQuant}
            onChange={(e) => onSelectQuant(e.target.value as QuantKey)}
            className="h-8.5 rounded-lg border border-slate-200 bg-slate-50/80 px-2 font-mono-num text-xs font-semibold text-slate-900 transition hover:border-slate-300 focus:border-teal-600 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-white"
          >
            {quantLevels.map((q) => (
              <option key={q.key} value={q.key}>
                {q.key.toUpperCase()}
                {q.key === 'q4' ? ' (Rec.)' : ''} · {q.bitsPerWeight}bpw
              </option>
            ))}
          </select>

          {/* Context Window Selector */}
          <select
            aria-label="Select context window size"
            value={contextK}
            onChange={(e) => onSelectContextK(Number(e.target.value))}
            className="h-8.5 rounded-lg border border-slate-200 bg-slate-50/80 px-2 font-mono-num text-xs font-semibold text-slate-900 transition hover:border-slate-300 focus:border-teal-600 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-white"
          >
            {CONTEXT_OPTIONS.map((k) => (
              <option key={k} value={k}>
                {k}K ctx
              </option>
            ))}
          </select>

          {/* Q8 KV Cache Toggle */}
          <button
            type="button"
            aria-pressed={kvQuantQ8}
            onClick={onToggleKvQuant}
            title="Enable 8-bit KV Cache (-ctk q8_0 -ctv q8_0) to cut context VRAM by ~46%"
            className={`inline-flex h-8.5 items-center gap-1 rounded-lg border px-2.5 font-mono-num text-xs font-medium transition ${
              kvQuantQ8
                ? 'border-teal-700/40 bg-teal-700/15 font-semibold text-teal-900 dark:border-teal-400/40 dark:bg-teal-400/15 dark:text-teal-300'
                : 'border-slate-200 bg-slate-50/80 text-slate-700 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            <Sparkles className="h-3 w-3" />
            <span>Q8 KV</span>
          </button>
        </div>

        {/* Right: Quiet Inline Telemetry + Conditional Reset */}
        <div className="flex items-center gap-3 text-xs">
          <span
            className="hidden font-mono-num text-slate-600 md:inline dark:text-slate-400"
            title="Estimated usable VRAM after OS & display reserve, and memory bandwidth"
          >
            <strong className="text-slate-900 dark:text-slate-200">
              ~{usableGb >= 1024 ? `${(usableGb / 1024).toFixed(1)} TB` : `${usableGb} GB`}
            </strong>{' '}
            usable · {selectedGpu.bandwidthGbS} GB/s
          </span>

          {(!isDefaultConfig || detectedGpu) && (
            <button
              type="button"
              onClick={handleReset}
              title="Reset rig and filters to defaults (24 GB, Q4, 32K)"
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition hover:border-slate-300 hover:text-slate-950 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:text-white"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* Detected GPU Status Banner (only shown after clicking Detect GPU) */}
      {detectedGpu && (
        <div
          role="status"
          className="border-t border-slate-200/70 bg-teal-500/[0.06] px-4 py-2 text-xs sm:px-6 lg:px-8 dark:border-slate-800/70 dark:bg-teal-950/30"
        >
          <div className="mx-auto flex max-w-7xl items-start justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {detectedGpu.status === 'exact' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-700 dark:text-teal-400" />
              ) : detectedGpu.status === 'unified' || detectedGpu.status === 'multi-variant' ? (
                <Cpu className="h-4 w-4 shrink-0 text-teal-700 dark:text-teal-400" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              )}
              <span className="font-display font-bold text-slate-950 dark:text-white">
                {detectedGpu.gpuName}
              </span>
              <span className="text-slate-600 dark:text-slate-300">{detectedGpu.note}</span>
              {detectedGpu.candidateVramOptions.length > 0 && (
                <div className="flex flex-wrap items-center gap-1">
                  {detectedGpu.candidateVramOptions.map((gb) => {
                    const isCurrent = selectedGpu.vramGb === findClosestGpuPreset(gb, gpus).vramGb;
                    return (
                      <button
                        key={gb}
                        type="button"
                        onClick={() => handleSelectCandidateVram(gb)}
                        className={`rounded-md px-2 py-0.5 font-mono-num text-[11px] font-semibold transition ${
                          isCurrent
                            ? 'bg-teal-700 text-white dark:bg-teal-500 dark:text-slate-950'
                            : 'border border-slate-200 bg-white text-slate-700 hover:border-teal-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                        }`}
                      >
                        {gb} GB
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setDetectedGpu(null)}
              aria-label="Dismiss GPU detection banner"
              className="rounded-lg p-1 text-slate-500 hover:bg-slate-200/60 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
