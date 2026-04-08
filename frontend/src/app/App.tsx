import { TokenizerPanel } from '../panels/tokenizer/TokenizerPanel';
import { SamplerPanel } from '../panels/sampler/SamplerPanel';
import { KVCachePanel } from '../panels/kvcache/KVCachePanel';
import { usePromptStore } from '../shared/stores/promptStore';
import { BLOCK_SIZE } from '../shared/colors';

/**
 * Dashboard layout. All panels read from the shared promptStore.
 *
 * Data flow:
 *   User types in Tokenizer -> promptStore.text updates
 *   Tokenizer calls backend -> promptStore.tokens updates
 *   KV Cache reads promptStore.tokenCount -> renders blocks
 *   Sampler reads promptStore.text -> calls backend for logits -> renders distribution
 *
 * One prompt, three views. No prop drilling.
 */
export function App() {
  const tokenCount = usePromptStore((s) => s.tokenCount);
  const numBlocks = Math.ceil(Math.max(tokenCount, 0) / BLOCK_SIZE);

  return (
    <div className="min-h-screen bg-slate-900 text-slate-200">
      <header className="border-b border-slate-800 px-4 py-2 flex items-center justify-between">
        <h1 className="text-lg font-bold text-white">llmd-playground</h1>
        <div className="text-xs text-slate-500 font-mono">
          {tokenCount} tokens | {numBlocks} blocks | {(numBlocks * 0.875).toFixed(1)} MB KV cache
        </div>
      </header>

      <main className="h-[calc(100vh-45px)] flex flex-col">
        {/* KV Cache: blocks driven by tokenizer output */}
        <div className="flex-1 min-h-0 border-b border-slate-800 p-4 overflow-y-auto">
          <KVCachePanel />
        </div>

        {/* Tokenizer + Sampler side by side */}
        <div className="h-[340px] flex-shrink-0 flex">
          <div className="flex-1 border-r border-slate-800 p-4 overflow-y-auto">
            <TokenizerPanel />
          </div>
          <div className="flex-1 p-4 overflow-y-auto">
            <SamplerPanel />
          </div>
        </div>
      </main>
    </div>
  );
}
