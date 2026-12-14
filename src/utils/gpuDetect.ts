import { GpuPreset } from '../types/models';

export type GpuDetectionStatus =
  | 'exact'
  | 'multi-variant'
  | 'unified'
  | 'masked'
  | 'unsupported';

export interface GpuDetectionResult {
  status: GpuDetectionStatus;
  gpuName: string;
  rawRenderer: string;
  method: 'WebGPU + WebGL' | 'WebGL' | 'WebGPU' | 'Fallback';
  detectedVramGb: number | null;
  candidateVramOptions: number[];
  matchedPreset: GpuPreset | null;
  maxBufferGb?: number;
  note: string;
}

interface GpuSignature {
  pattern: RegExp;
  label?: string;
  vramGb: number;
  variants?: number[];
  unified?: boolean;
}

/**
 * Known GPU renderer signatures mapped to physical VRAM (or Unified Memory defaults).
 * Ordered from most specific (Ti / Super / Laptop / Pro / Max / Ultra) to base models.
 */
const GPU_SIGNATURES: GpuSignature[] = [
  // NVIDIA Datacenter / Workstation
  { pattern: /\bb200\b/i, vramGb: 192 },
  { pattern: /\bh200\b/i, vramGb: 141 },
  { pattern: /\bh100\b/i, vramGb: 80 },
  { pattern: /\ba100\b.*80/i, vramGb: 80 },
  { pattern: /\ba100\b/i, vramGb: 80, variants: [40, 80] },
  { pattern: /\b(dgx\s*spark|gb10)\b/i, vramGb: 128, unified: true },
  { pattern: /\brtx\s*pro\s*6000\b/i, vramGb: 96 },
  { pattern: /\b(rtx\s*6000\s*ada|rtx\s*a6000|l40s|l40)\b/i, vramGb: 48 },
  { pattern: /\brtx\s*5000\s*ada\b/i, vramGb: 32 },
  { pattern: /\b(rtx\s*a5000|rtx\s*4500\s*ada|nvidia\s*l4\b)/i, vramGb: 24 },
  { pattern: /\brtx\s*4000\s*ada\b/i, vramGb: 20 },
  { pattern: /\brtx\s*a4000\b/i, vramGb: 16 },

  // NVIDIA GeForce RTX 50 Series
  { pattern: /\brtx\s*5090\b.*(laptop|mobile|max-q)/i, vramGb: 24 },
  { pattern: /\brtx\s*5090\b/i, vramGb: 32 },
  { pattern: /\brtx\s*5080\b/i, vramGb: 16 },
  { pattern: /\brtx\s*5070\s*ti\b/i, vramGb: 16 },
  { pattern: /\brtx\s*5070\b.*(laptop|mobile|max-q)/i, vramGb: 8 },
  { pattern: /\brtx\s*5070\b/i, vramGb: 12 },
  { pattern: /\brtx\s*5060\s*ti\b.*16/i, vramGb: 16 },
  { pattern: /\brtx\s*5060\s*ti\b/i, vramGb: 16, variants: [8, 16] },
  { pattern: /\brtx\s*5060\b/i, vramGb: 8 },

  // NVIDIA GeForce RTX 40 Series
  { pattern: /\brtx\s*4090\b.*(laptop|mobile|max-q)/i, vramGb: 16 },
  { pattern: /\brtx\s*4090\b/i, vramGb: 24 },
  { pattern: /\brtx\s*4080\b.*(laptop|mobile|max-q)/i, vramGb: 12 },
  { pattern: /\brtx\s*4080\b/i, vramGb: 16 },
  { pattern: /\brtx\s*4070\s*ti\s*super\b/i, vramGb: 16 },
  { pattern: /\brtx\s*4070\b.*(laptop|mobile|max-q)/i, vramGb: 8 },
  { pattern: /\brtx\s*4070\b/i, vramGb: 12 },
  { pattern: /\brtx\s*4060\s*ti\b.*16/i, vramGb: 16 },
  { pattern: /\brtx\s*4060\s*ti\b/i, vramGb: 8, variants: [8, 16] },
  { pattern: /\brtx\s*4060\b/i, vramGb: 8 },
  { pattern: /\brtx\s*4050\b/i, vramGb: 8 },

  // NVIDIA GeForce RTX 30 Series
  { pattern: /\brtx\s*3090\b/i, vramGb: 24 },
  { pattern: /\brtx\s*3080\s*ti\b/i, vramGb: 12 },
  { pattern: /\brtx\s*3080\b.*(laptop|mobile|max-q)/i, vramGb: 8, variants: [8, 16] },
  { pattern: /\brtx\s*3080\b.*12\s*gb/i, vramGb: 12 },
  { pattern: /\brtx\s*3080\b/i, vramGb: 10, variants: [10, 12] },
  { pattern: /\brtx\s*3070\b/i, vramGb: 8 },
  { pattern: /\brtx\s*3060\s*ti\b/i, vramGb: 8 },
  { pattern: /\brtx\s*3060\b.*(laptop|mobile|max-q)/i, vramGb: 6 },
  { pattern: /\brtx\s*3060\b/i, vramGb: 12, variants: [8, 12] },
  { pattern: /\brtx\s*3050\b/i, vramGb: 8 },

  // NVIDIA GeForce RTX 20 Series
  { pattern: /\brtx\s*2080\s*ti\b/i, vramGb: 11 },
  { pattern: /\brtx\s*2080\b/i, vramGb: 8 },
  { pattern: /\brtx\s*2070\b/i, vramGb: 8 },
  { pattern: /\brtx\s*2060\b/i, vramGb: 8, variants: [6, 12] },

  // AMD Radeon PRO & Strix Halo
  { pattern: /\bradeon\s*pro\s*w7900\b/i, vramGb: 48 },
  { pattern: /\bradeon\s*pro\s*w7800\b/i, vramGb: 32 },
  { pattern: /\b(radeon\s*8060s|strix\s*halo|ai\s*max\+?\s*395)\b/i, vramGb: 128, variants: [32, 64, 128], unified: true },

  // AMD Radeon RX 9000 / 7000 / 6000
  { pattern: /\brx\s*9070\b/i, vramGb: 16 },
  { pattern: /\brx\s*9060\b/i, vramGb: 16, variants: [8, 16] },
  { pattern: /\brx\s*7900\s*xtx\b/i, vramGb: 24 },
  { pattern: /\brx\s*7900\s*xt\b/i, vramGb: 20 },
  { pattern: /\brx\s*7900\s*gre\b/i, vramGb: 16 },
  { pattern: /\brx\s*7800\s*xt\b/i, vramGb: 16 },
  { pattern: /\brx\s*7700\s*xt\b/i, vramGb: 12 },
  { pattern: /\brx\s*7600\s*xt\b/i, vramGb: 16 },
  { pattern: /\brx\s*7600\b/i, vramGb: 8 },
  { pattern: /\brx\s*69[05]0\s*xt\b/i, vramGb: 16 },
  { pattern: /\brx\s*6800\b/i, vramGb: 16 },
  { pattern: /\brx\s*67[05]0\s*xt\b/i, vramGb: 12 },
  { pattern: /\brx\s*66[05]0\b/i, vramGb: 8 },

  // Intel Arc
  { pattern: /\barc\s*pro\s*b60\b/i, vramGb: 24 },
  { pattern: /\barc\s*b580\b/i, vramGb: 12 },
  { pattern: /\barc\s*b570\b/i, vramGb: 10 },
  { pattern: /\barc\s*a770\b/i, vramGb: 16, variants: [8, 16] },
  { pattern: /\barc\s*a750\b/i, vramGb: 8 },
  { pattern: /\barc\s*a580\b/i, vramGb: 8 },

  // Apple Silicon (Unified Memory)
  { pattern: /\bapple\s*m[1-5]\s*ultra\b/i, vramGb: 128, variants: [64, 128, 256, 512], unified: true },
  { pattern: /\bapple\s*m[1-5]\s*max\b/i, vramGb: 64, variants: [32, 48, 64, 128], unified: true },
  { pattern: /\bapple\s*m[1-5]\s*pro\b/i, vramGb: 24, variants: [16, 24, 32, 48], unified: true },
  { pattern: /\bapple\s*m[1-5]\b/i, vramGb: 16, variants: [8, 16, 24, 32], unified: true },
  { pattern: /\bapple\s*gpu\b/i, vramGb: 16, variants: [8, 16, 24, 32, 64, 128], unified: true },
];

export function findClosestGpuPreset(vramGb: number, presets: GpuPreset[]): GpuPreset {
  if (presets.length === 0) {
    throw new Error('No GPU presets available');
  }
  const sorted = [...presets].sort((a, b) => a.vramGb - b.vramGb);
  // Exact match first
  const exact = sorted.find((p) => p.vramGb === vramGb);
  if (exact) return exact;

  // Pick closest preset by ratio so e.g. 10GB -> 8GB/12GB, 20GB -> 24GB, 96GB -> 128GB
  let best = sorted[0];
  let bestDist = Infinity;
  for (const preset of sorted) {
    const dist = Math.abs(Math.log2(preset.vramGb) - Math.log2(Math.max(1, vramGb)));
    if (dist < bestDist) {
      bestDist = dist;
      best = preset;
    }
  }
  return best;
}

function cleanRendererName(raw: string): string {
  let cleaned = raw.trim();

  // Extract inside ANGLE (Vendor, Renderer, Backend)
  const angleMatch = cleaned.match(/^ANGLE\s*\(([^,]+),\s*([^,)]+)/i);
  if (angleMatch && angleMatch[2]) {
    cleaned = angleMatch[2].trim();
  }

  // Remove Direct3D / OpenGL / Vulkan / hex PCI device IDs
  cleaned = cleaned
    .replace(/\s*\(0x[0-9a-fA-F]+\)/g, '')
    .replace(/\s*Direct3D\d*\s*vs_\d+_\d+\s*ps_\d+_\d+/gi, '')
    .replace(/\s*Direct3D\d*/gi, '')
    .replace(/\s*OpenGL\s*Engine/gi, '')
    .replace(/\s*Vulkan.*$/i, '')
    .replace(/\s*PCIe\/SSE2/gi, '')
    .replace(/\s*\/PCIe\/SSE2/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

  return cleaned || raw.trim();
}

async function probeWebGpu(): Promise<{
  name: string;
  vendor: string;
  maxBufferGb?: number;
} | null> {
  if (typeof navigator === 'undefined') return null;
  const navGpu = (navigator as Navigator & {
    gpu?: {
      requestAdapter?: (opts?: { powerPreference?: string }) => Promise<{
        info?: { description?: string; device?: string; vendor?: string; architecture?: string };
        requestAdapterInfo?: () => Promise<{
          description?: string;
          device?: string;
          vendor?: string;
          architecture?: string;
        }>;
        limits?: { maxBufferSize?: number };
      } | null>;
    };
  }).gpu;

  if (!navGpu?.requestAdapter) return null;

  try {
    const adapter = await navGpu.requestAdapter({ powerPreference: 'high-performance' });
    if (!adapter) return null;

    const info = adapter.info ?? (await adapter.requestAdapterInfo?.()) ?? {};
    const maxBufferGb = adapter.limits?.maxBufferSize
      ? Number((adapter.limits.maxBufferSize / 1024 ** 3).toFixed(1))
      : undefined;

    const rawName = [info.description, info.device, info.vendor, info.architecture]
      .filter((s): s is string => Boolean(s && s.trim()))
      .join(' ')
      .trim();

    return {
      name: rawName,
      vendor: info.vendor ?? '',
      maxBufferGb,
    };
  } catch {
    return null;
  }
}

function probeWebGl(): { renderer: string; vendor: string } | null {
  if (typeof document === 'undefined') return null;
  try {
    const canvas = document.createElement('canvas');
    const gl =
      (canvas.getContext('webgl2', { powerPreference: 'high-performance' }) as WebGL2RenderingContext | null) ||
      (canvas.getContext('webgl', { powerPreference: 'high-performance' }) as WebGLRenderingContext | null);

    if (!gl) return null;

    const debugExt = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = debugExt
      ? String(gl.getParameter(debugExt.UNMASKED_RENDERER_WEBGL) ?? '')
      : String(gl.getParameter(gl.RENDERER) ?? '');
    const vendor = debugExt
      ? String(gl.getParameter(debugExt.UNMASKED_VENDOR_WEBGL) ?? '')
      : String(gl.getParameter(gl.VENDOR) ?? '');

    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return { renderer: renderer.trim(), vendor: vendor.trim() };
  } catch {
    return null;
  }
}

export async function detectLocalGpu(presets: GpuPreset[]): Promise<GpuDetectionResult> {
  const [webGpuInfo, webGlInfo] = await Promise.all([probeWebGpu(), Promise.resolve(probeWebGl())]);

  const method: GpuDetectionResult['method'] =
    webGpuInfo && webGlInfo
      ? 'WebGPU + WebGL'
      : webGpuInfo
      ? 'WebGPU'
      : webGlInfo
      ? 'WebGL'
      : 'Fallback';

  // Prefer the richer renderer string (WebGL UNMASKED_RENDERER often includes exact RTX/RX model)
  const webGlRenderer = webGlInfo?.renderer ?? '';
  const webGpuName = webGpuInfo?.name ?? '';
  const rawRenderer =
    webGlRenderer.length >= webGpuName.length ? webGlRenderer || webGpuName : webGpuName;

  if (!rawRenderer) {
    return {
      status: 'unsupported',
      gpuName: 'GPU blocked by browser',
      rawRenderer: '',
      method: 'Fallback',
      detectedVramGb: null,
      candidateVramOptions: [8, 12, 16, 24, 32],
      matchedPreset: null,
      note: 'Your browser blocked WebGPU and WebGL hardware info. Select your VRAM tier manually below.',
    };
  }

  const cleanedName = cleanRendererName(rawRenderer);
  const searchCorpus = `${rawRenderer} ${webGpuName} ${webGlInfo?.vendor ?? ''}`;

  // Check for software / generic masked renderers (Firefox privacy, SwiftShader, llvmpipe)
  const isMasked =
    /^(webgl|google swiftshader|swiftshader|llvmpipe|mesa|microsoft basic render|angle)/i.test(
      cleanedName
    ) && !/(nvidia|geforce|rtx|gtx|radeon|amd|intel|arc|apple)/i.test(searchCorpus);

  if (isMasked) {
    return {
      status: 'masked',
      gpuName: cleanedName,
      rawRenderer,
      method,
      detectedVramGb: null,
      candidateVramOptions: [8, 12, 16, 24, 32],
      matchedPreset: null,
      maxBufferGb: webGpuInfo?.maxBufferGb,
      note: 'Your browser privacy settings hide the exact GPU model. Pick your VRAM tier below to filter fitting models.',
    };
  }

  // Match against known GPU VRAM database
  for (const sig of GPU_SIGNATURES) {
    if (sig.pattern.test(searchCorpus)) {
      const matchedPreset = findClosestGpuPreset(sig.vramGb, presets);

      if (sig.unified) {
        return {
          status: 'unified',
          gpuName: cleanedName,
          rawRenderer,
          method,
          detectedVramGb: sig.vramGb,
          candidateVramOptions: sig.variants ?? [16, 24, 32, 64, 128],
          matchedPreset,
          maxBufferGb: webGpuInfo?.maxBufferGb,
          note: `Unified Memory detected (${cleanedName}). Browsers hide exact total RAM—selected ${matchedPreset.shortLabel} by default; tap your exact RAM size if different.`,
        };
      }

      if (sig.variants && sig.variants.length > 1) {
        return {
          status: 'multi-variant',
          gpuName: cleanedName,
          rawRenderer,
          method,
          detectedVramGb: sig.vramGb,
          candidateVramOptions: sig.variants,
          matchedPreset,
          maxBufferGb: webGpuInfo?.maxBufferGb,
          note: `Detected ${cleanedName}, which ships in multiple VRAM capacities (${sig.variants.join(' / ')} GB). Selected ${matchedPreset.shortLabel}—confirm if yours differs.`,
        };
      }

      return {
        status: 'exact',
        gpuName: cleanedName,
        rawRenderer,
        method,
        detectedVramGb: sig.vramGb,
        candidateVramOptions: [],
        matchedPreset,
        maxBufferGb: webGpuInfo?.maxBufferGb,
        note: `Matched ${cleanedName} (${sig.vramGb} GB VRAM) via ${method} and filtered models to your ${matchedPreset.shortLabel} budget.`,
      };
    }
  }

  // Integrated Intel / AMD iGPU fallback
  if (/(intel.*(iris|uhd|graphics)|amd\s*radeon\s*(graphics|vega|\d{3}m))/i.test(searchCorpus)) {
    const fallbackPreset = findClosestGpuPreset(8, presets);
    return {
      status: 'unified',
      gpuName: cleanedName,
      rawRenderer,
      method,
      detectedVramGb: 8,
      candidateVramOptions: [8, 16, 24, 32],
      matchedPreset: fallbackPreset,
      maxBufferGb: webGpuInfo?.maxBufferGb,
      note: `Integrated GPU detected (${cleanedName}). Shared system RAM is used for inference—selected ${fallbackPreset.shortLabel}; adjust if your laptop has more shared memory.`,
    };
  }

  // Unknown discrete GPU — show detected name & let user confirm VRAM
  const defaultPreset = findClosestGpuPreset(16, presets);
  return {
    status: 'masked',
    gpuName: cleanedName,
    rawRenderer,
    method,
    detectedVramGb: null,
    candidateVramOptions: [8, 12, 16, 24, 32],
    matchedPreset: defaultPreset,
    maxBufferGb: webGpuInfo?.maxBufferGb,
    note: `Detected ${cleanedName}, but browsers don't expose raw VRAM capacity directly. Pick your card's VRAM size below.`,
  };
}
