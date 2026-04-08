import { useState, useEffect, useRef, useCallback } from 'react';
import { ProbabilityChart } from './ProbabilityChart';
import { SamplingSliders } from './SamplingSliders';
import { usePromptStore } from '../../shared/stores/promptStore';
import { apiPost } from '../../shared/api/client';
import type { SamplingParams, SamplingStage, SamplingResponse } from '../../shared/types/sampler';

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

/**
 * SamplerPanel calls the backend for ALL sampling computation.
 * No client-side math -- Python is the single source of truth.
 *
 * Flow:
 *   1. Prompt changes -> POST /api/inference/sample (prompt + params)
 *   2. Backend tokenizes, gets logits from vLLM (or uses snapshot), runs sampling pipeline
 *   3. Returns all stages + selected token
 *   4. Frontend just renders the result
 */
export function SamplerPanel() {
  const { text, chatTemplate, templatedText } = usePromptStore();

  const [result, setResult] = useState<SamplingResponse | null>(null);
  const [params, setParams] = useState<SamplingParams>(DEFAULT_PARAMS);
  const [activeStage, setActiveStage] = useState('top_p');
  const [loading, setLoading] = useState(false);
  const [source, setSource] = useState<'live' | 'snapshot' | 'none'>('none');
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Fetch sampling result from backend
  const fetchSampling = useCallback(
    async (promptText: string, samplingParams: SamplingParams) => {
      if (!promptText.trim()) {
        setResult(null);
        setSource('none');
        return;
      }

      setLoading(true);
      try {
        // Single endpoint handles both live and snapshot modes
        const response = await apiPost<SamplingResponse & { source: string }>(
          '/inference/sample',
          { prompt: promptText, params: samplingParams },
        );
        setResult(response);
        setSource(response.source === 'snapshot' ? 'snapshot' : 'live');
      } catch {
        // Fallback to snapshot-based sampling
        try {
          const response = await apiPost<SamplingResponse>('/sample', {
            snapshot_id: 'geography_step_0',
            params: samplingParams,
          });
          setResult(response);
          setSource('snapshot');
        } catch {
          setSource('none');
        }
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  // Re-fetch when prompt or params change
  useEffect(() => {
    const promptText = chatTemplate && templatedText ? templatedText : text;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => fetchSampling(promptText, params), 500);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [text, chatTemplate, templatedText, params, fetchSampling]);

  const currentStage: SamplingStage | null =
    result?.stages.find((s) => s.name === activeStage) ??
    result?.stages[result.stages.length - 1] ??
    null;

  const handleResample = () => {
    const promptText = chatTemplate && templatedText ? templatedText : text;
    fetchSampling(promptText, params);
  };

  return (
    <div className="flex flex-col gap-2 h-full">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-white">Sampling</h2>
        <div className="flex items-center gap-2">
          {source === 'live' && (
            <span className="text-[10px] bg-green-900/50 text-green-300 px-1.5 py-0.5 rounded">
              Live vLLM
            </span>
          )}
          {source === 'snapshot' && (
            <span className="text-[10px] bg-amber-900/50 text-amber-300 px-1.5 py-0.5 rounded">
              Cached
            </span>
          )}
          {loading && (
            <span className="text-[10px] text-slate-500">Loading...</span>
          )}
        </div>
      </div>

      {result && (
        <div className="text-[10px] text-slate-500">
          {source === 'snapshot' ? (
            <span>
              No GPU -- showing cached predictions for: <span className="text-amber-300 font-mono">"{result.prompt}"</span>
              <span className="text-slate-600 ml-1">(deploy with GPU for live predictions on your prompt)</span>
            </span>
          ) : (
            <span>
              Next token after: <span className="text-slate-400 font-mono">...{text.slice(-50)}</span>
            </span>
          )}
        </div>
      )}

      {/* Stage tabs */}
      {result && (
        <div className="flex gap-1 flex-wrap">
          {result.stages.map((stage) => (
            <button
              key={stage.name}
              onClick={() => setActiveStage(stage.name)}
              className={`
                px-2 py-0.5 text-[10px] rounded transition-colors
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
      )}

      {/* Probability chart */}
      <div className="flex-1 min-h-0 overflow-y-auto">
        {currentStage ? (
          <ProbabilityChart
            tokens={currentStage.tokens}
            selectedTokenId={result?.selected_token?.id}
          />
        ) : (
          <div className="text-slate-500 text-xs italic py-4 text-center">
            {loading ? 'Getting predictions...' : 'Type a prompt to see predictions'}
          </div>
        )}
      </div>

      {/* Sliders */}
      <SamplingSliders params={params} onChange={setParams} />

      {/* Sample button + result */}
      <div className="flex items-center gap-3">
        <button
          onClick={handleResample}
          disabled={!text.trim()}
          className="px-3 py-1 bg-blue-600 hover:bg-blue-500 disabled:opacity-30 text-white text-xs rounded-lg transition-colors font-medium"
        >
          Sample
        </button>
        {result?.selected_token && (
          <div className="text-xs">
            <span className="text-slate-400">Next: </span>
            <span className="text-amber-400 font-mono font-semibold">{result.selected_token.text}</span>
            <span className="text-slate-500 ml-1">
              ({(result.selected_token.probability * 100).toFixed(1)}%)
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
