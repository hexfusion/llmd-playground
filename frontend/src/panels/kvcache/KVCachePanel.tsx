import { useState, useEffect, useMemo } from 'react';
import { BlockGrid } from './BlockGrid';
import { BLOCK_SIZE, BLOCK_COLORS } from '../../shared/colors';
import { usePromptStore } from '../../shared/stores/promptStore';
import { listScenarios, getAllIterations } from '../../shared/api/kvcache';
import { RequestTimeline } from './RequestTimeline';
import { BlockTables } from './BlockTables';
import type { BlockStatus, KVCacheIteration, ScenarioInfo } from '../../shared/types/kvcache';

const TOTAL_BLOCKS = 64;
const BLOCK_SIZE_BYTES = 4 * 128 * 16 * 2 * 2 * 28;
const NUM_KV_HEADS = 4;
const HEAD_DIM = 128;
const NUM_LAYERS = 28;

type Mode = 'live' | 'scenario';

export function KVCachePanel() {
  const tokenCount = usePromptStore((s) => s.tokenCount);
  const [mode, setMode] = useState<Mode>('live');

  // Scenario playback state
  const [, setScenarios] = useState<ScenarioInfo[]>([]);
  const [selectedScenario, setSelectedScenario] = useState('');
  const [iterations, setIterations] = useState<KVCacheIteration[]>([]);
  const [currentIter, setCurrentIter] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [highlightRequest, setHighlightRequest] = useState<string | null>(null);

  // Load scenarios for scenario mode
  useEffect(() => {
    listScenarios()
      .then((s) => {
        setScenarios(s);
        if (s.length > 0) setSelectedScenario(s[0].id);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!selectedScenario || mode !== 'scenario') return;
    getAllIterations(selectedScenario)
      .then((iters) => { setIterations(iters); setCurrentIter(0); setPlaying(false); })
      .catch(() => {});
  }, [selectedScenario, mode]);

  // Playback timer
  useEffect(() => {
    if (!playing || mode !== 'scenario') return;
    const timer = setInterval(() => {
      setCurrentIter((prev) => {
        if (prev >= iterations.length - 1) { setPlaying(false); return prev; }
        return prev + 1;
      });
    }, 800);
    return () => clearInterval(timer);
  }, [playing, iterations.length, mode]);

  // Live mode: blocks from tokenizer
  const liveBlocks: BlockStatus[] = useMemo(() => {
    const numUsed = Math.ceil(Math.max(tokenCount, 0) / BLOCK_SIZE);
    return Array.from({ length: TOTAL_BLOCKS }, (_, i) => ({
      physical_id: i,
      request_id: i < numUsed ? 'req-A' : null,
      status: (i < numUsed ? 'used' : 'free') as 'used' | 'free',
      logical_id: i < numUsed ? i : null,
      block_hash: null,
      ref_count: i < numUsed ? 1 : 0,
    }));
  }, [tokenCount]);

  const numUsedBlocks = Math.ceil(Math.max(tokenCount, 0) / BLOCK_SIZE);
  const usedMemoryKB = numUsedBlocks * BLOCK_SIZE_BYTES / 1024;

  // Scenario mode: current iteration
  const scenarioIter = iterations[currentIter] ?? null;
  const prevIter = currentIter > 0 ? iterations[currentIter - 1] : null;
  const changedBlocks = useMemo(() => {
    if (!scenarioIter || !prevIter) return new Set<number>();
    const changed = new Set<number>();
    for (let i = 0; i < scenarioIter.blocks.length; i++) {
      if (scenarioIter.blocks[i].status !== prevIter.blocks[i].status ||
          scenarioIter.blocks[i].request_id !== prevIter.blocks[i].request_id) {
        changed.add(i);
      }
    }
    return changed;
  }, [scenarioIter, prevIter]);

  return (
    <div className="flex flex-col gap-2 h-full">
      {/* Header + mode toggle */}
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-white">KV Cache</h2>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setMode('live')}
            className={`text-[10px] px-2 py-0.5 rounded transition-colors ${
              mode === 'live' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Live
          </button>
          <button
            onClick={() => setMode('scenario')}
            className={`text-[10px] px-2 py-0.5 rounded transition-colors ${
              mode === 'scenario' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Scenario
          </button>
          <span className="text-[10px] text-slate-600">
            Qwen2.5-7B-AWQ | {NUM_LAYERS}L x {NUM_KV_HEADS}KV x {HEAD_DIM}d
          </span>
        </div>
      </div>

      {mode === 'live' ? (
        /* ===== LIVE MODE ===== */
        <>
          {/* Stats */}
          <div className="flex gap-4 text-xs">
            <div>
              <span className="text-slate-500">Tokens: </span>
              <span className="text-white font-mono">{tokenCount}</span>
            </div>
            <div>
              <span className="text-slate-500">Blocks: </span>
              <span className="text-white font-mono">{numUsedBlocks}</span>
              <span className="text-slate-600"> / {TOTAL_BLOCKS}</span>
            </div>
            <div>
              <span className="text-slate-500">KV memory: </span>
              <span className="text-white font-mono">{usedMemoryKB.toFixed(0)} KB</span>
            </div>
            {numUsedBlocks > 0 && (
              <div>
                <span className="text-slate-500">Last block: </span>
                <span className="text-white font-mono">
                  {tokenCount % BLOCK_SIZE || BLOCK_SIZE}/{BLOCK_SIZE} slots
                </span>
              </div>
            )}
          </div>

          {/* Block grid */}
          <div className="flex-1 min-h-0">
            <div className="text-[10px] text-slate-500 mb-1">
              Physical Memory ({BLOCK_SIZE} tokens/block, {(BLOCK_SIZE_BYTES / 1024).toFixed(0)} KB/block)
            </div>
            <BlockGrid blocks={liveBlocks} columns={16} />
          </div>

          {/* Math */}
          <div className="text-[10px] text-slate-600 font-mono">
            {tokenCount} tokens = {numUsedBlocks} block{numUsedBlocks !== 1 ? 's' : ''} x {(BLOCK_SIZE_BYTES / 1024).toFixed(0)} KB = {usedMemoryKB.toFixed(0)} KB GPU memory
          </div>
        </>
      ) : (
        /* ===== SCENARIO MODE ===== */
        <>
          {/* Playback controls */}
          <div className="flex items-center gap-2">
            <button onClick={() => { setCurrentIter((p) => Math.max(0, p - 1)); setPlaying(false); }}
              disabled={currentIter === 0}
              className="px-2 py-0.5 text-xs bg-slate-700 rounded hover:bg-slate-600 disabled:opacity-30">
              &#9664;
            </button>
            <button onClick={() => setPlaying((p) => !p)}
              className="px-3 py-0.5 text-xs bg-blue-600 hover:bg-blue-500 rounded text-white min-w-[50px]">
              {playing ? 'Pause' : 'Play'}
            </button>
            <button onClick={() => { setCurrentIter((p) => Math.min(iterations.length - 1, p + 1)); setPlaying(false); }}
              disabled={currentIter >= iterations.length - 1}
              className="px-2 py-0.5 text-xs bg-slate-700 rounded hover:bg-slate-600 disabled:opacity-30">
              &#9654;
            </button>
            <input type="range" min={0} max={Math.max(iterations.length - 1, 0)} value={currentIter}
              onChange={(e) => { setCurrentIter(parseInt(e.target.value)); setPlaying(false); }}
              className="flex-1 h-1.5 bg-slate-700 rounded-full appearance-none cursor-pointer accent-blue-500" />
            <span className="text-xs text-slate-400 font-mono">iter {scenarioIter?.iteration ?? 0}</span>
          </div>

          {scenarioIter && (
            <>
              {/* Stats */}
              <div className="flex gap-4 text-xs">
                <div><span className="text-slate-500">Used: </span><span className="text-white font-mono">{scenarioIter.stats.used_blocks}</span></div>
                <div><span className="text-slate-500">Cached: </span><span className="text-purple-300 font-mono">{scenarioIter.stats.cached_blocks}</span></div>
                <div><span className="text-slate-500">Free: </span><span className="text-slate-400 font-mono">{scenarioIter.stats.free_blocks}</span></div>
              </div>

              {/* Grid + sidebar */}
              <div className="flex-1 min-h-0 flex gap-3">
                <div className="flex-1 flex flex-col gap-2 min-w-0">
                  <BlockGrid blocks={scenarioIter.blocks} columns={16}
                    highlightRequest={highlightRequest} changedBlocks={changedBlocks} />
                  <RequestTimeline iterations={iterations} currentIter={currentIter} />
                </div>
                <div className="w-64 flex-shrink-0 overflow-y-auto flex flex-col gap-2">
                  <BlockTables tables={scenarioIter.block_tables}
                    highlightRequest={highlightRequest} onHighlight={setHighlightRequest} />
                  {scenarioIter.events.length > 0 && (
                    <div>
                      <div className="text-[10px] text-slate-500 mb-0.5">Events</div>
                      {scenarioIter.events.map((e, i) => (
                        <div key={i} className="text-[10px] text-slate-400 font-mono leading-tight">{e}</div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </>
      )}

      {/* Legend */}
      <div className="flex gap-3 text-[10px] flex-wrap flex-shrink-0">
        <div className="flex items-center gap-1">
          <div className="w-2.5 h-2.5 rounded-sm bg-slate-800/40 border border-slate-700" />
          <span className="text-slate-500">Free</span>
        </div>
        {mode === 'scenario' && (
          <div className="flex items-center gap-1">
            <div className="w-2.5 h-2.5 rounded-sm bg-purple-500/40 border border-purple-400" />
            <span className="text-slate-500">Prefix cached</span>
          </div>
        )}
        {[0, 1, 2, 3, 4].map((idx) => {
          const c = BLOCK_COLORS[idx];
          return (
            <div key={idx} className="flex items-center gap-1">
              <div className={`w-2.5 h-2.5 rounded-sm ${c.bg} border ${c.border}`} />
              <span className="text-slate-500">B{idx}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
