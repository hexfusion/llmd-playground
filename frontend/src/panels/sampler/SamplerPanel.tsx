import { useState, useEffect, useMemo } from 'react';
import { ProbabilityChart } from './ProbabilityChart';
import { SamplingSliders } from './SamplingSliders';
import { computeSamplingPipeline } from './samplerMath';
import { listSnapshots, sample } from '../../shared/api/sampler';
import type { SamplingParams, SnapshotInfo, LogitToken, SamplingStage, TokenProbability } from '../../shared/types/sampler';

const DEFAULT_PARAMS: SamplingParams = {
  temperature: 1.0,
  top_k: -1,
  top_p: 1.0,
  repetition_penalty: 1.0,
};

const STAGE_LABELS: Record<string, string> = {
  raw: 'Raw Logits',
  repetition_penalty: 'After Rep. Penalty',
  temperature: 'After Temperature',
  top_k: 'After Top-k',
  top_p: 'Final (After Top-p)',
};

export function SamplerPanel() {
  const [snapshots, setSnapshots] = useState<SnapshotInfo[]>([]);
  const [selectedSnapshotId, setSelectedSnapshotId] = useState<string>('');
  const [snapshotTokens, setSnapshotTokens] = useState<LogitToken[]>([]);
  const [previousTokenIds, setPreviousTokenIds] = useState<number[]>([]);
  const [prompt, setPrompt] = useState('');
  const [params, setParams] = useState<SamplingParams>(DEFAULT_PARAMS);
  const [activeStage, setActiveStage] = useState('top_p');
  const [selectedToken, setSelectedToken] = useState<TokenProbability | null>(null);
  const [loading, setLoading] = useState(true);

  // Load snapshot list on mount
  useEffect(() => {
    listSnapshots()
      .then((snaps) => {
        setSnapshots(snaps);
        if (snaps.length > 0) {
          setSelectedSnapshotId(snaps[0].id);
        }
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  // Load snapshot data when selection changes
  useEffect(() => {
    if (!selectedSnapshotId) return;
    setLoading(true);
    sample(selectedSnapshotId, DEFAULT_PARAMS)
      .then((result) => {
        // Extract raw tokens from the backend response
        const rawStage = result.stages.find((s) => s.name === 'raw');
        if (rawStage) {
          setSnapshotTokens(
            rawStage.tokens.map((t) => ({ id: t.id, text: t.text, logit: t.logit })),
          );
        }
        setPrompt(result.prompt);
        setPreviousTokenIds([]);
        setSelectedToken(null);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [selectedSnapshotId]);

  // Client-side computation -- instant on slider change
  const pipeline = useMemo(() => {
    if (snapshotTokens.length === 0) return null;
    return computeSamplingPipeline(snapshotTokens, params, previousTokenIds);
  }, [snapshotTokens, params, previousTokenIds]);

  const currentStage: SamplingStage | null = useMemo(() => {
    if (!pipeline) return null;
    return pipeline.stages.find((s) => s.name === activeStage) ?? pipeline.stages[pipeline.stages.length - 1];
  }, [pipeline, activeStage]);

  const handleSample = () => {
    if (!pipeline) return;
    // Re-compute to get a fresh random sample
    const result = computeSamplingPipeline(snapshotTokens, params, previousTokenIds);
    setSelectedToken(result.selectedToken);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full text-slate-500">
        Loading snapshots...
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 h-full">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-white">Sampling</h2>
        <select
          value={selectedSnapshotId}
          onChange={(e) => setSelectedSnapshotId(e.target.value)}
          className="bg-slate-700 text-sm text-slate-200 rounded px-2 py-1 border border-slate-600 max-w-[240px] truncate"
        >
          {snapshots.map((s) => (
            <option key={s.id} value={s.id}>
              {s.prompt}
            </option>
          ))}
        </select>
      </div>

      {prompt && (
        <div className="text-xs text-slate-500">
          Prompt: <span className="text-slate-300 font-mono">{prompt}</span>
        </div>
      )}

      {/* Stage tabs */}
      <div className="flex gap-1 flex-wrap">
        {pipeline?.stages.map((stage) => (
          <button
            key={stage.name}
            onClick={() => setActiveStage(stage.name)}
            className={`
              px-2 py-1 text-xs rounded transition-colors
              ${activeStage === stage.name
                ? 'bg-blue-600 text-white'
                : 'bg-slate-700/50 text-slate-400 hover:text-slate-200'
              }
            `}
          >
            {STAGE_LABELS[stage.name] ?? stage.name}
          </button>
        ))}
      </div>

      {/* Probability chart */}
      <div className="flex-1 min-h-0 overflow-y-auto">
        {currentStage && (
          <ProbabilityChart
            tokens={currentStage.tokens}
            selectedTokenId={selectedToken?.id}
          />
        )}
      </div>

      {/* Sliders */}
      <SamplingSliders params={params} onChange={setParams} />

      {/* Sample button + result */}
      <div className="flex items-center gap-3">
        <button
          onClick={handleSample}
          className="px-4 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-sm rounded-lg transition-colors font-medium"
        >
          Sample
        </button>
        {selectedToken && (
          <div className="text-sm">
            <span className="text-slate-400">Selected: </span>
            <span className="text-amber-400 font-mono font-semibold">{selectedToken.text}</span>
            <span className="text-slate-500 ml-2">
              ({(selectedToken.probability * 100).toFixed(1)}%)
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
