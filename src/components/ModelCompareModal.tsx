import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  LocalAIModel,
  GpuPreset,
  QuantKey,
  INTELLIGENCE_SCORE_SCALE,
} from '../types/models';
import { VramEstimate, formatParamsB } from '../utils/vram';
import { buildRunCommand } from '../utils/cli';
import { CompatibilityBadge } from './CompatibilityBadge';
import { X, Layers, Code2, Brain, ArrowRight, Check, Copy, Sparkles } from 'lucide-react';

export interface ComparedModelItem {
  model: LocalAIModel;
  vram: VramEstimate;
}

interface ModelCompareModalProps {
  isOpen: boolean;
  onClose: () => void;
  models: ComparedModelItem[];
  selectedGpu: GpuPreset;
  selectedQuant: QuantKey;
  contextK: number;
  kvQuantQ8: boolean;
  onRemoveModel: (modelId: string) => void;
  onOpenDetails: (model: LocalAIModel) => void;
}

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export const ModelCompareModal: React.FC<ModelCompareModalProps> = ({
  isOpen,
  onClose,
  models,
  selectedGpu,
  selectedQuant,
  contextK,
  kvQuantQ8,
  onRemoveModel,
  onOpenDetails,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copyErrorId, setCopyErrorId] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!isOpen || models.length === 0) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    closeButtonRef.current?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Tab' || !dialogRef.current) return;
      const focusables = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
      ).filter((el) => el.offsetParent !== null);
      if (focusables.length === 0) return;

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey) {
        if (document.activeElement === first || !dialogRef.current.contains(document.activeElement)) {
          e.preventDefault();
          last.focus();
        }
      } else if (document.activeElement === last || !dialogRef.current.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      previousFocusRef.current?.focus?.();
    };
  }, [isOpen, models.length > 0]);

  const leaders = useMemo(() => {
    if (models.length < 2) {
      return {
        coding: null as number | null,
        intel: null as number | null,
        vram: null as number | null,
        speed: null as number | null,
      };
    }
    const speeds = models
      .map((m) => m.vram.estTokensPerSec)
      .filter((s): s is number => typeof s === 'number');
    return {
      coding: Math.max(...models.map((m) => m.model.codingScore)),
      intel: Math.max(...models.map((m) => m.model.intelligenceScore)),
      vram: Math.min(...models.map((m) => m.vram.totalVramGb)),
      speed: speeds.length > 0 ? Math.max(...speeds) : null,
    };
  }, [models]);

  if (!isOpen || models.length === 0) return null;

  const handleCopyCommand = async (model: LocalAIModel) => {
    const cmd = buildRunCommand(model, contextK, kvQuantQ8, selectedQuant);
    try {
      await navigator.clipboard.writeText(cmd);
      setCopyErrorId(null);
      setCopiedId(model.id);
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      setCopyErrorId(model.id);
      window.setTimeout(() => setCopyErrorId(null), 3000);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/70 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="compare-modal-title"
    >
      <div
        ref={dialogRef}
        className="relative flex max-h-[92vh] w-full max-w-6xl flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#11151f]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200/80 px-6 py-4 dark:border-slate-800">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-teal-500/10 text-teal-700 dark:text-teal-400">
                <Layers className="h-3.5 w-3.5" />
              </span>
              <h2
                id="compare-modal-title"
                className="font-display text-lg font-bold text-slate-900 dark:text-white"
              >
                Side-by-Side Model Comparison
              </h2>
              <span className="rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 font-mono-num text-[11px] font-semibold text-slate-700 dark:border-slate-800 dark:bg-slate-800 dark:text-slate-300">
                {models.length} of 4 selected
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              Evaluated on {selectedGpu.name} ({selectedGpu.vramGb} GB · {selectedGpu.bandwidthGbS} GB/s) at{' '}
              <span className="font-mono-num font-semibold">{selectedQuant.toUpperCase()}</span> ·{' '}
              <span className="font-mono-num font-semibold">{contextK}K</span> context · Q8 KV:{' '}
              <span className="font-mono-num font-semibold">{kvQuantQ8 ? 'ON' : 'OFF'}</span>
            </p>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Close comparison"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Comparison Columns Container */}
        <div className="overflow-x-auto overflow-y-auto p-6 locai-scrollbar">
          <div className="grid min-w-[640px] grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {models.map(({ model, vram }) => {
              const usedPct = Math.min(100, Math.round((vram.totalVramGb / selectedGpu.vramGb) * 100));
              const ptsPerGb = (model.codingScore / vram.totalVramGb).toFixed(1);
              const isBestCoding = leaders.coding !== null && model.codingScore === leaders.coding;
              const isBestIntel = leaders.intel !== null && model.intelligenceScore === leaders.intel;
              const isLowestVram = leaders.vram !== null && vram.totalVramGb === leaders.vram;
              const isBestSpeed =
                leaders.speed !== null &&
                typeof vram.estTokensPerSec === 'number' &&
                vram.estTokensPerSec === leaders.speed;

              return (
                <div
                  key={model.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200/90 bg-slate-50/50 p-4 transition-all dark:border-slate-800/90 dark:bg-[#131722]"
                >
                  {/* Model Header */}
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-3 w-3 shrink-0 rounded-full"
                          style={{ backgroundColor: model.creatorColor }}
                        />
                        <span className="text-[11px] font-semibold tracking-wider text-slate-600 uppercase dark:text-slate-400">
                          {model.creator}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveModel(model.id)}
                        aria-label={`Remove ${model.name} from comparison`}
                        className="rounded p-1 text-slate-500 hover:bg-slate-200 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                        title={`Remove ${model.name} from comparison`}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <h3 className="mt-1.5 line-clamp-1 font-display text-base font-bold text-slate-900 dark:text-white">
                      {model.name}
                    </h3>

                    {/* Compatibility Badge */}
                    <div className="mt-2.5">
                      <CompatibilityBadge
                        status={vram.fitStatus}
                        label={vram.fitLabel}
                        size="sm"
                        tooltipText={vram.incompatibilityReason || undefined}
                      />
                    </div>

                    {/* Memory Footprint & Bar */}
                    <div
                      className={`mt-4 rounded-xl border bg-white p-3 dark:bg-[#0c0f16] ${
                        isLowestVram
                          ? 'border-teal-500/40 ring-1 ring-teal-500/20'
                          : 'border-slate-200/70 dark:border-slate-800/70'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-700 dark:text-slate-300">
                          Total VRAM
                        </span>
                        <span className="inline-flex items-center gap-1.5 font-mono-num font-bold text-slate-900 dark:text-white">
                          {vram.totalVramGb} GB
                          {isLowestVram && (
                            <span className="rounded bg-teal-500/15 px-1.5 py-0.5 text-[11px] font-semibold text-teal-800 dark:text-teal-300">
                              Lightest
                            </span>
                          )}
                        </span>
                      </div>

                      {/* Bar Gauge */}
                      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div
                          className={`h-full transition-all duration-300 ${
                            vram.fitStatus === 'comfortable'
                              ? 'bg-teal-600 dark:bg-teal-400'
                              : vram.fitStatus === 'tight'
                              ? 'bg-amber-500'
                              : vram.fitStatus === 'offload'
                              ? 'bg-slate-600 dark:bg-slate-400'
                              : 'bg-rose-600'
                          }`}
                          style={{ width: `${usedPct}%` }}
                        />
                      </div>

                      <div className="mt-2 flex items-center justify-between font-mono-num text-[11px]">
                        <span className="text-slate-600 dark:text-slate-400">
                          {vram.headroomGb >= 0
                            ? `+${vram.headroomGb} GB headroom`
                            : `${vram.headroomGb} GB deficit`}
                        </span>
                        <span className="text-slate-600 dark:text-slate-400">
                          {usedPct}% of rig
                        </span>
                      </div>

                      <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-2 font-mono-num text-[11px] text-slate-500 dark:border-slate-800/60 dark:text-slate-400">
                        <span>Wt: {vram.weightsGb}G</span>
                        <span>KV: {vram.kvCacheGb}G</span>
                        <span>Buf: {vram.overheadGb}G</span>
                      </div>
                    </div>

                    {/* Benchmark Scores */}
                    <div className="mt-3.5 space-y-2">
                      <div
                        className={`flex items-center justify-between rounded-lg px-3 py-2 text-xs ${
                          isBestCoding
                            ? 'bg-teal-500/10 ring-1 ring-teal-500/30 dark:bg-teal-500/15'
                            : 'bg-white dark:bg-[#0c0f16]'
                        }`}
                      >
                        <span className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                          <Code2 className="h-3.5 w-3.5 text-teal-700 dark:text-cyan-400" />
                          Coding Score
                        </span>
                        <span className="font-mono-num font-bold text-teal-800 dark:text-cyan-300">
                          {model.codingScore} / 100
                        </span>
                      </div>

                      <div
                        className={`flex items-center justify-between rounded-lg px-3 py-2 text-xs ${
                          isBestIntel
                            ? 'bg-teal-500/10 ring-1 ring-teal-500/30 dark:bg-teal-500/15'
                            : 'bg-white dark:bg-[#0c0f16]'
                        }`}
                      >
                        <span className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                          <Brain className="h-3.5 w-3.5 text-slate-700 dark:text-slate-300" />
                          Intelligence (AA v5)
                        </span>
                        <span className="font-mono-num font-bold text-slate-950 dark:text-white">
                          {model.intelligenceScore} / {INTELLIGENCE_SCORE_SCALE}
                        </span>
                      </div>

                      <div className="flex items-center justify-between rounded-lg bg-white px-3 py-2 text-xs dark:bg-[#0c0f16]">
                        <span className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                          <Sparkles className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                          VRAM Efficiency
                        </span>
                        <span className="font-mono-num font-semibold text-slate-900 dark:text-white">
                          {ptsPerGb} pts/GB
                        </span>
                      </div>
                    </div>

                    {/* Architecture & Specs */}
                    <div className="mt-3.5 space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                      <div className="flex justify-between border-b border-slate-100 py-1 dark:border-slate-800/60">
                        <span className="text-slate-500 dark:text-slate-400">Architecture</span>
                        <span className="font-semibold">{model.architecture}</span>
                      </div>
                      <div className="flex justify-between border-b border-slate-100 py-1 dark:border-slate-800/60">
                        <span className="text-slate-500 dark:text-slate-400">Parameters</span>
                        <span className="font-mono-num">
                          {formatParamsB(model.totalParamsB)}
                          {model.architecture === 'MoE' && ` (${model.activeParamsB}B active)`}
                        </span>
                      </div>
                      <div className="flex justify-between border-b border-slate-100 py-1 dark:border-slate-800/60">
                        <span className="text-slate-500 dark:text-slate-400">Context Window</span>
                        <span className="font-mono-num">{model.contextWindowK}K tokens</span>
                      </div>
                      <div className="flex justify-between border-b border-slate-100 py-1 dark:border-slate-800/60">
                        <span className="text-slate-500 dark:text-slate-400">Speed (Decode)</span>
                        <span
                          className={`font-mono-num font-semibold ${
                            isBestSpeed ? 'text-teal-700 dark:text-teal-400' : ''
                          }`}
                        >
                          {vram.estTokensPerSec ? `~${vram.estTokensPerSec} tok/s` : 'Not available'}
                        </span>
                      </div>
                      <div className="flex justify-between py-1">
                        <span className="text-slate-500 dark:text-slate-400">License</span>
                        <span className="max-w-[120px] truncate text-right font-medium">
                          {model.license}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="mt-5 space-y-2 border-t border-slate-200/60 pt-3 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => handleCopyCommand(model)}
                      className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white py-1.5 text-xs font-semibold text-slate-700 shadow-2xs hover:border-slate-400 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-slate-600"
                    >
                      {copiedId === model.id ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
                          <span>Copied!</span>
                        </>
                      ) : copyErrorId === model.id ? (
                        <span className="text-rose-700 dark:text-rose-400">Clipboard blocked</span>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
                          <span>Copy Run Command</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => onOpenDetails(model)}
                      className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-teal-700 py-1.5 text-xs font-semibold text-white shadow-2xs transition hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
                    >
                      <span>Full Specifications</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
