import type { LogitToken, SamplingParams, TokenProbability, SamplingStage } from '../../shared/types/sampler';

function stableSoftmax(logits: number[]): number[] {
  const max = Math.max(...logits);
  const exps = logits.map((l) => Math.exp(l - max));
  const sum = exps.reduce((a, b) => a + b, 0);
  return exps.map((e) => e / sum);
}

function toTokenProbs(
  tokens: LogitToken[],
  logits: number[],
  mask?: boolean[],
): TokenProbability[] {
  const masked = mask
    ? logits.map((l, i) => (mask[i] ? l : -Infinity))
    : logits;
  const probs = stableSoftmax(masked);

  const result: TokenProbability[] = tokens.map((t, i) => ({
    id: t.id,
    text: t.text,
    logit: logits[i],
    probability: mask && !mask[i] ? 0 : probs[i],
    is_filtered: mask ? !mask[i] : false,
  }));

  result.sort((a, b) => b.probability - a.probability);
  return result;
}

export interface LocalSamplingResult {
  stages: SamplingStage[];
  selectedToken: TokenProbability;
  randomValue: number;
}

export function computeSamplingPipeline(
  tokens: LogitToken[],
  params: SamplingParams,
  previousTokenIds: number[] = [],
): LocalSamplingResult {
  const n = tokens.length;
  let logits = tokens.map((t) => t.logit);
  const stages: SamplingStage[] = [];

  // Stage 0: Raw
  stages.push({
    name: 'raw',
    tokens: toTokenProbs(tokens, logits),
    cumulative_probabilities: [],
    cutoff_index: null,
  });

  // Stage 1: Repetition penalty
  const prevSet = new Set(previousTokenIds);
  const penalized = logits.map((l, i) => {
    if (!prevSet.has(tokens[i].id)) return l;
    return l > 0 ? l / params.repetition_penalty : l * params.repetition_penalty;
  });
  logits = penalized;
  stages.push({
    name: 'repetition_penalty',
    tokens: toTokenProbs(tokens, logits),
    cumulative_probabilities: [],
    cutoff_index: null,
  });

  // Stage 2: Temperature
  const temp = params.temperature === 0 ? 0.01 : params.temperature;
  const scaled = logits.map((l) => l / temp);
  stages.push({
    name: 'temperature',
    tokens: toTokenProbs(tokens, scaled),
    cumulative_probabilities: [],
    cutoff_index: null,
  });

  // Stage 3: Top-k
  const topkMask = new Array(n).fill(true);
  if (params.top_k > 0 && params.top_k < n) {
    const indexed = scaled.map((v, i) => ({ v, i }));
    indexed.sort((a, b) => b.v - a.v);
    for (let j = params.top_k; j < n; j++) {
      topkMask[indexed[j].i] = false;
    }
  }
  stages.push({
    name: 'top_k',
    tokens: toTokenProbs(tokens, scaled, topkMask),
    cumulative_probabilities: [],
    cutoff_index: params.top_k > 0 && params.top_k < n ? n - params.top_k : null,
  });

  // Stage 4: Top-p
  const toppMask = [...topkMask];
  const survivingLogits = scaled.map((l, i) => (topkMask[i] ? l : -Infinity));
  const survivingProbs = stableSoftmax(survivingLogits);
  const indexed = survivingProbs.map((p, i) => ({ p, i }));
  indexed.sort((a, b) => b.p - a.p);

  if (params.top_p < 1.0) {
    let cumulative = 0;
    let cutoff = indexed.length;
    for (let j = 0; j < indexed.length; j++) {
      cumulative += indexed[j].p;
      if (cumulative >= params.top_p) {
        cutoff = j + 1;
        break;
      }
    }
    for (let j = cutoff; j < indexed.length; j++) {
      toppMask[indexed[j].i] = false;
    }
  }

  // Final probabilities
  const finalLogits = scaled.map((l, i) => (toppMask[i] ? l : -Infinity));
  const finalProbs = stableSoftmax(finalLogits);

  // Cumulative probabilities for CDF viz
  const finalIndexed = finalProbs.map((p, i) => ({ p, i }));
  finalIndexed.sort((a, b) => b.p - a.p);
  const cumulativeProbs: number[] = [];
  let cumSum = 0;
  for (const { p } of finalIndexed) {
    cumSum += p;
    cumulativeProbs.push(cumSum);
  }

  stages.push({
    name: 'top_p',
    tokens: toTokenProbs(tokens, scaled, toppMask),
    cumulative_probabilities: cumulativeProbs,
    cutoff_index: null,
  });

  // Sample
  let selectedIdx: number;
  let randomValue: number;
  if (params.temperature === 0) {
    selectedIdx = finalProbs.indexOf(Math.max(...finalProbs));
    randomValue = 0;
  } else {
    randomValue = Math.random();
    let cumul = 0;
    selectedIdx = finalProbs.length - 1;
    for (let i = 0; i < finalProbs.length; i++) {
      cumul += finalProbs[i];
      if (cumul >= randomValue) {
        selectedIdx = i;
        break;
      }
    }
  }

  const selectedToken: TokenProbability = {
    id: tokens[selectedIdx].id,
    text: tokens[selectedIdx].text,
    logit: tokens[selectedIdx].logit,
    probability: finalProbs[selectedIdx],
    is_filtered: false,
  };

  return { stages, selectedToken, randomValue };
}
