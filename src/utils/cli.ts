import { LocalAIModel, QuantKey } from '../types/models';

const QUANT_GGUF_HINT: Record<QuantKey, string> = {
  q2: 'UD-Q2_K_XL',
  q3: 'UD-Q3_K_XL',
  q4: 'UD-Q4_K_XL',
  q6: 'Q6_K',
  q8: 'Q8_0',
  bf16: 'BF16',
};

/**
 * Builds a copy-ready local run command honoring the user's active context window,
 * Q8 KV cache setting, and quantization choice.
 */
export function buildRunCommand(
  model: LocalAIModel,
  contextK: number,
  kvQuantQ8: boolean,
  selectedQuant?: QuantKey
): string {
  const base = model.runCommand || `ollama run ${model.id.toLowerCase()}`;
  const isLlamaCpp = /\b(llama-cli|llama-server)\b/i.test(base);
  const isOllama = /\bollama\b/i.test(base);

  if (isLlamaCpp) {
    let cmd = base;
    if (selectedQuant) {
      const targetTag = QUANT_GGUF_HINT[selectedQuant];
      // Replace common GGUF quant tags inside -hf repo:TAG or filenames when present
      cmd = cmd.replace(
        /(:)(UD-)?(Q[2-8]_[A-Z0-9_]+|BF16|FP16|IQ[1-4]_[A-Z0-9_]+)\b/i,
        `$1${targetTag}`
      );
    }
    const parts = [cmd];
    if (!cmd.includes('-c ') && !cmd.includes('--ctx-size')) {
      parts.push(`-c ${contextK * 1024}`);
    }
    if (kvQuantQ8 && !cmd.includes('-ctk')) {
      parts.push('-ctk q8_0 -ctv q8_0');
    }
    return parts.join(' ');
  }

  if (isOllama) {
    const envVars: string[] = [];
    if (contextK !== 32) {
      envVars.push(`OLLAMA_CONTEXT_LENGTH=${contextK * 1024}`);
    }
    if (kvQuantQ8) {
      envVars.push('OLLAMA_FLASH_ATTENTION=1', 'OLLAMA_KV_CACHE_TYPE=q8_0');
    }
    return envVars.length > 0 ? `${envVars.join(' ')} ${base}` : base;
  }

  return base;
}
