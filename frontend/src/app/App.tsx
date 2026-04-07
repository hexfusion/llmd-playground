import { TokenizerPanel } from '../panels/tokenizer/TokenizerPanel';
import { SamplerPanel } from '../panels/sampler/SamplerPanel';

export function App() {
  return (
    <div className="min-h-screen bg-slate-900 text-slate-200">
      {/* Header */}
      <header className="border-b border-slate-800 px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h1 className="text-xl font-bold text-white">llmd-playground</h1>
          <span className="text-xs text-slate-500 bg-slate-800 px-2 py-0.5 rounded">
            Phase 1
          </span>
        </div>
        <div className="text-xs text-slate-600">
          See inside LLM inference
        </div>
      </header>

      {/* Two-panel layout */}
      <main className="flex flex-col lg:flex-row gap-0 h-[calc(100vh-53px)]">
        <div className="flex-1 border-r border-slate-800 p-6 overflow-y-auto">
          <TokenizerPanel />
        </div>
        <div className="flex-1 p-6 overflow-y-auto">
          <SamplerPanel />
        </div>
      </main>
    </div>
  );
}
